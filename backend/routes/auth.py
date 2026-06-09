# backend/routes/auth.py
from datetime import datetime, timedelta
from typing import List

import logging
import uuid
import json
from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from sqlalchemy.orm import Session

from backend.database.session import get_db
from backend.models.models import User, UserProfile, UserPreferences, RefreshToken, UserSession, Watchlist
from backend.schemas.schemas import (
    UserRegisterRequest, UserLoginRequest, TokenResponse, GoogleOAuthRequest,
    UserHydratedResponse, UserPreferencesUpdate, UserPreferencesResponse, UserSessionResponse
)
from backend.database.security import (
    hash_password, verify_password, create_access_token, create_refresh_token,
    decode_refresh_token, sanitize_input, check_rate_limit
)
from backend.middleware.auth import (
    get_current_user, verify_google_id_token, CredentialsException
)

logger = logging.getLogger("InvestmentCompass.AuthRoutes")
router = APIRouter(prefix="/auth", tags=["Production Security & Auth Gateway"])

@router.post("/register", response_model=UserHydratedResponse, status_code=status.HTTP_201_CREATED)
def register_user(req_body: UserRegisterRequest, request: Request, db: Session = Depends(get_db)):
    """
    Onboards a new investor. Validates data formats, secures password keys with 12-round bcrypt hashes,
    and initializes profile metadata structures dynamically.
    """
    # Brute force protection
    ip_addr = request.client.host if request.client else "127.0.0.1"
    ok, error_msg = check_rate_limit(ip_addr, "register", max_requests=10, window_seconds=60)
    if not ok:
        raise HTTPException(status_code=429, detail=error_msg)

    # Input validation / sanitization
    sanitized_email = sanitize_input(req_body.email).lower()
    sanitized_fn = sanitize_input(req_body.first_name)
    sanitized_ln = sanitize_input(req_body.last_name)

    existing_user = db.query(User).filter(User.email == sanitized_email).first()
    if existing_user:
        logger.warning(f"Registration failure: Email {sanitized_email} already registered")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User already registered with this email address."
        )

    # Create new secure User
    try:
        new_user = User(
            email=sanitized_email,
            password_hash=hash_password(req_body.password),
            role="USER",
            is_active=True
        )
        db.add(new_user)
        db.flush() # Gain access to UUID without fully committing

        # Initialize profile
        new_profile = UserProfile(
            user_id=new_user.id,
            first_name=sanitized_fn,
            last_name=sanitized_ln,
            phone=sanitize_input(req_body.phone) if req_body.phone else None,
            pan_number=sanitize_input(req_body.pan_number).upper() if req_body.pan_number else None,
            tax_status=sanitize_input(req_body.tax_status),
            is_active=True
        )
        db.add(new_profile)

        # Initialize preferences
        default_alert_json = json.dumps({"email": True, "sms": False, "sebi_circulars_alert": True})
        default_portfolio_json = json.dumps({"currency": "INR", "auto_update_nav": True})
        
        new_preferences = UserPreferences(
            user_id=new_user.id,
            alert_preferences=default_alert_json,
            portfolio_settings=default_portfolio_json,
            risk_profile=sanitize_input(req_body.risk_profile)
        )
        db.add(new_preferences)

        db.commit()
        logger.info(f"Successfully onboarded user index {new_user.email} with matching profile metadata")
        return new_user
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to commit registration for user {req_body.email}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Registration failed due to structural database assertion issues."
        )

@router.post("/login", response_model=TokenResponse)
def login_user(req_body: UserLoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    """
    Validates user credentials, authenticates passwords, establishes session logs,
    and generates HttpOnly JWT access/refresh token structures.
    """
    # Brute force protection
    ip_addr = request.client.host if request.client else "127.0.0.1"
    ok, error_msg = check_rate_limit(ip_addr, "login", max_requests=5, window_seconds=60)
    if not ok:
        raise HTTPException(status_code=429, detail=error_msg)

    sanitized_email = sanitize_input(req_body.email).lower()
    user = db.query(User).filter(User.email == sanitized_email, User.is_active == True).first()
    
    if not user or not verify_password(req_body.password, user.password_hash):
        logger.warning(f"Failed login attempt for {sanitized_email} from IP {ip_addr}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password credentials provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Establish JWT payload
    user_payload = {"sub": str(user.id), "email": user.email, "role": user.role}
    access_token = create_access_token(user_payload)
    refresh_token = create_refresh_token(user_payload)

    # Save active Refresh Token record for Rotation and revocation audits
    try:
        expires_at_dt = datetime.utcnow() + timedelta(days=7)
        db_token = RefreshToken(
            user_id=user.id,
            token=refresh_token,
            expires_at=expires_at_dt,
            is_revoked=False
        )
         # Invalidate any stale active refresh tokens before adding new
        db.query(RefreshToken).filter(RefreshToken.user_id == user.id, RefreshToken.is_revoked == False).update({"is_revoked": True})
        
        db.add(db_token)

        # Log User Session audit activity
        user_agent = request.headers.get("User-Agent", "unknown")
        db_session = UserSession(
            user_id=user.id,
            ip_address=ip_addr,
            user_agent=user_agent,
            is_active=True
        )
        db.add(db_session)
        db.commit()
    except Exception as e:
        db.rollback()
        logger.error(f"Error persisting session context for user {user.email}: {e}")

    # Set secure HttpOnly cookies
    response.set_cookie(
        key="access_token",
        value=f"Bearer {access_token}",
        httponly=True,
        max_age=1800, # 30 min
        expires=1800,
        samesite="lax",
        secure=False, # True if HTTPS on domain
        path="/"
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        max_age=604800, # 7 days
        expires=604800,
        samesite="lax",
        secure=False,
        path="/"
    )
    # CSRF cookie for browser validations
    csrf_token_str = str(uuid.uuid4())
    response.set_cookie(
        key="csrf_token",
        value=csrf_token_str,
        httponly=False, # Readable by JS client framework
        max_age=1800,
        samesite="lax",
        secure=False,
        path="/"
    )

    logger.info(f"Successful authentication session generated for user {user.email}")
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }

@router.post("/refresh", response_model=TokenResponse)
def refresh_session_token(request: Request, response: Response, db: Session = Depends(get_db)):
    """
    Enforces Refresh Token Rotation. Takes old valid refresh token, revokes it instantly,
    and supplies a fresh access/refresh token pair.
    """
    old_refresh_token = request.cookies.get("refresh_token")
    if not old_refresh_token:
        # Check header fallback
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.lower().startswith("bearer "):
            old_refresh_token = auth_header[7:]

    if not old_refresh_token:
        raise HTTPException(status_code=401, detail="Refresh Token credential missing.")

    payload = decode_refresh_token(old_refresh_token)
    if not payload:
        raise HTTPException(status_code=401, detail="Refresh Token sign check failed or expired.")

    user_id_str = payload.get("sub")
    db_token = db.query(RefreshToken).filter(
        RefreshToken.token == old_refresh_token,
        RefreshToken.is_revoked == False
    ).first()

    if not db_token or db_token.expires_at < datetime.utcnow():
        if db_token:
            db_token.is_revoked = True
            db.commit()
        raise HTTPException(status_code=401, detail="Refresh Token revoked or expired. Please login again.")

    user = db.query(User).filter(User.id == db_token.user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=401, detail="User account disabled during session heartbeat.")

    # Apply Refresh Token Rotation - Revoke current
    db_token.is_revoked = True

    # Generate new pair
    user_payload = {"sub": str(user.id), "email": user.email, "role": user.role}
    new_access_token = create_access_token(user_payload)
    new_refresh_token = create_refresh_token(user_payload)

    # Persist the new token
    expires_at_dt = datetime.utcnow() + timedelta(days=7)
    db_new_token = RefreshToken(
        user_id=user.id,
        token=new_refresh_token,
        expires_at=expires_at_dt,
        is_revoked=False
    )
    db.add(db_new_token)
    db.commit()

    # Update cookies
    response.set_cookie(
        key="access_token",
        value=f"Bearer {new_access_token}",
        httponly=True,
        max_age=1800,
        samesite="lax",
        secure=False,
        path="/"
    )
    response.set_cookie(
        key="refresh_token",
        value=new_refresh_token,
        httponly=True,
        max_age=604800,
        samesite="lax",
        secure=False,
        path="/"
    )

    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer"
    }

@router.post("/oauth/google-login", response_model=TokenResponse)
async def google_login(req_body: GoogleOAuthRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    """
    Google OAuth Authentication Endpoint. Receives authentic identity credentials, triggers verification requests,
    and sets up automatic JIT profile provisioning to hydrate security session logs.
    """
    user_data = await verify_google_id_token(req_body.id_token)
    email = user_data["email"].lower()

    user = db.query(User).filter(User.email == email).first()
    if not user:
        # Just-In-Time user onboarding provisioning
        logger.info(f"JIT Provisioning new Google User: {email}")
        try:
            # Generate temporary secure password for compatibility with other mechanisms
            random_pw_hash = hash_password(str(uuid.uuid4()))
            user = User(
                email=email,
                password_hash=random_pw_hash,
                role="USER",
                is_active=True,
                source_system="google_oauth_federation"
            )
            db.add(user)
            db.flush()

            new_profile = UserProfile(
                user_id=user.id,
                first_name=user_data["first_name"],
                last_name=user_data["last_name"],
                is_active=True,
                source_system="google_oauth_federation"
            )
            db.add(new_profile)

            # Initialize defaults
            default_pref = UserPreferences(
                user_id=user.id,
                alert_preferences=json.dumps({"email": True, "sms": False, "sebi_circulars_alert": True}),
                portfolio_settings=json.dumps({"currency": "INR"}),
                risk_profile="MODERATE"
            )
            db.add(default_pref)
            db.commit()
        except Exception as e:
            db.rollback()
            logger.error(f"Google Federation automatic sign-up crashed for user {email}: {e}")
            raise HTTPException(status_code=500, detail="Automated OAuth onboarding failed.")

    # Create session tokens
    user_payload = {"sub": str(user.id), "email": user.email, "role": user.role}
    access_token = create_access_token(user_payload)
    refresh_token = create_refresh_token(user_payload)

    # Invalidate other refresh tokens and record active details
    db.query(RefreshToken).filter(RefreshToken.user_id == user.id, RefreshToken.is_revoked == False).update({"is_revoked": True})
    expires_at_dt = datetime.utcnow() + timedelta(days=7)
    db_token = RefreshToken(user_id=user.id, token=refresh_token, expires_at=expires_at_dt)
    
    ip_addr = request.client.host if request.client else "127.0.0.1"
    user_agent = request.headers.get("User-Agent", "unknown")
    db_session = UserSession(user_id=user.id, ip_address=ip_addr, user_agent=user_agent)
    
    db.add(db_token)
    db.add(db_session)
    db.commit()

    # Set response credentials cookies
    response.set_cookie("access_token", f"Bearer {access_token}", httponly=True, max_age=1800, samesite="lax", path="/")
    response.set_cookie("refresh_token", refresh_token, httponly=True, max_age=604800, samesite="lax", path="/")
    response.set_cookie("csrf_token", str(uuid.uuid4()), httponly=False, max_age=1800, samesite="lax", path="/")

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }

@router.post("/logout", status_code=status.HTTP_200_OK)
def logout_user(request: Request, response: Response, db: Session = Depends(get_db)):
    """
    Performs logout with explicit cleanups on secure cookies, invalidates session trackers,
    and revokes authorization tokens.
    """
    refresh_token = request.cookies.get("refresh_token")
    if refresh_token:
        db_token = db.query(RefreshToken).filter(RefreshToken.token == refresh_token).first()
        if db_token:
            db_token.is_revoked = True
            
            # Deactivate Session record in user session catalog
            active_session = db.query(UserSession).filter(
                UserSession.user_id == db_token.user_id,
                UserSession.is_active == True
            ).first()
            if active_session:
                active_session.is_active = False
            
            db.commit()

    # Overwrite secure cookies with negative expiration limits to invalidate immediately
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    response.delete_cookie("csrf_token", path="/")

    return {"detail": "Logged out successfully. All sessions revoked."}

@router.get("/me", response_model=UserHydratedResponse)
def get_user_hydration_context(current_user: User = Depends(get_current_user)):
    """
    Fetches comprehensive user context during app start to hydrate front-end user profile,
    watchlists, alert preferences, and risk criteria.
    """
    return current_user

@router.put("/me/preferences", response_model=UserPreferencesResponse)
def update_user_preferences(
    req_body: UserPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Modifies alert triggers, settings arrays, or risk profile properties.
    Ensures that values are sanitized to protect database consistency.
    """
    pref = db.query(UserPreferences).filter(UserPreferences.user_id == current_user.id).first()
    if not pref:
        pref = UserPreferences(user_id=current_user.id)
        db.add(pref)

    if req_body.alert_preferences is not None:
        sanitized_alert = sanitize_input(req_body.alert_preferences)
        # Validate JSON content format
        try:
            json.loads(sanitized_alert)
            pref.alert_preferences = sanitized_alert
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid JSON array format supplied for alerts.")

    if req_body.portfolio_settings is not None:
        sanitized_portfolio = sanitize_input(req_body.portfolio_settings)
        try:
            json.loads(sanitized_portfolio)
            pref.portfolio_settings = sanitized_portfolio
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid JSON array format supplied for portfolio settings.")

    if req_body.risk_profile is not None:
        pref.risk_profile = sanitize_input(req_body.risk_profile).upper()

    db.commit()
    db.refresh(pref)
    logger.info(f"User preferences updated for: {current_user.email}")
    return pref

@router.get("/me/sessions", response_model=List[UserSessionResponse])
def get_user_session_telemetry(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Returns active session catalogs to let users identify credentials misuse, IP breaches,
    and track security footprints.
    """
    sessions = db.query(UserSession).filter(
        UserSession.user_id == current_user.id,
        UserSession.is_active == True
    ).order_by(UserSession.login_at.desc()).all()
    return sessions
