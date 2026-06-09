# backend/database/security.py
import os
import uuid
import re
from datetime import datetime, timedelta
from typing import Optional, Dict, List, Tuple
import jwt
import bcrypt

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "prod_super_secret_sec_compass_key_983274923")
JWT_REFRESH_SECRET_KEY = os.getenv("JWT_REFRESH_SECRET_KEY", "prod_super_secret_ref_compass_key_382947294")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))

# Simple in-memory rate limiting state for brute force protection
# Key: ip_address + endpoint -> list of timestamps
RATE_LIMIT_STORE: Dict[str, List[datetime]] = {}
BLOCKLISTED_IPS: Dict[str, datetime] = {}

def hash_password(password: str) -> str:
    """
    Hashes a password securely using bcrypt.
    """
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verifies a plain password against the secure hashed variant.
    """
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Generates a secure cryptographically signed JWT Access Token.
    """
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "access"})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Generates a secure cryptographically signed Refresh Token.
    """
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh", "jti": str(uuid.uuid4())})
    encoded_jwt = jwt.encode(to_encode, JWT_REFRESH_SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[dict]:
    """
    Decodes and validates a JWT access token.
    """
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "access":
            return None
        return payload
    except jwt.PyJWTError:
        return None

def decode_refresh_token(token: str) -> Optional[dict]:
    """
    Decodes and validates a JWT refresh token.
    """
    try:
        payload = jwt.decode(token, JWT_REFRESH_SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "refresh":
            return None
        return payload
    except jwt.PyJWTError:
        return None

def sanitize_input(text: str) -> str:
    """
    Protects against XSS and injection by stripping basic HTML/Script elements.
    """
    if not text:
        return ""
    # Strip HTML tags
    clean = re.compile('<.*?>')
    cleaned_text = re.sub(clean, '', text)
    # Strip JavaScript event handlers and common script blocks
    cleaned_text = re.sub(r'(javascript:|onload=|onerror=|onclick=)', '', cleaned_text, flags=re.IGNORECASE)
    return cleaned_text

def check_rate_limit(ip_address: str, endpoint: str, max_requests: int = 5, window_seconds: int = 60) -> Tuple[bool, str]:
    """
    Basic Rate-Limiter sliding window tracking with automated IP blocklasting.
    Prevents brute-force access attempts.
    """
    now = datetime.utcnow()
    
    # Check if IP is blocklisted
    if ip_address in BLOCKLISTED_IPS:
        block_expiry = BLOCKLISTED_IPS[ip_address]
        if now < block_expiry:
            remaining_seconds = int((block_expiry - now).total_seconds())
            return False, f"IP blocklisted. Try again in {remaining_seconds} seconds due to brute force mitigation."
        else:
            del BLOCKLISTED_IPS[ip_address]

    key = f"{ip_address}:{endpoint}"
    if key not in RATE_LIMIT_STORE:
        RATE_LIMIT_STORE[key] = []

    # Clean stale requests
    cutoff = now - timedelta(seconds=window_seconds)
    RATE_LIMIT_STORE[key] = [t for t in RATE_LIMIT_STORE[key] if t > cutoff]

    # Append new attempt
    RATE_LIMIT_STORE[key].append(now)

    # If count exceeds limits, trigger 5 minute IP cooldown
    if len(RATE_LIMIT_STORE[key]) > max_requests:
        BLOCKLISTED_IPS[ip_address] = now + timedelta(minutes=5)
        return False, "Rate limit exceeded. Temporary brute-force cooldown block for 5 minutes triggered."

    return True, ""
