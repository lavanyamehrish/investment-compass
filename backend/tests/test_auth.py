# backend/tests/test_auth.py
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import uuid

from backend.main import app
from backend.database.session import get_db
from backend.models.models import Base

# Setup isolated database for testing auth
SQLALCHEMY_DATABASE_URL = "sqlite:///./test_auth_database.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="module")
def setup_auth_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

@pytest.fixture
def auth_client(setup_auth_db):
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()
            
    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_user_registration_lifecycle(auth_client):
    """
    Verifies user registration establishes user entries, profile records, and preference structures.
    """
    payload = {
        "email": "test_investor@example.com",
        "password": "secure_password_9923",
        "first_name": "Test",
        "last_name": "Investor",
        "phone": "+919999999999",
        "pan_number": "ABCDE1234F",
        "tax_status": "RESIDENT_INDIVIDUAL",
        "risk_profile": "AGGRESSIVE"
    }
    
    response = auth_client.post("/api/auth/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "test_investor@example.com"
    assert data["role"] == "USER"
    assert data["profile"]["first_name"] == "Test"
    assert data["preferences"]["risk_profile"] == "AGGRESSIVE"


def test_user_registration_duplicate_email(auth_client):
    """
    Prevents onboarding duplicates.
    """
    payload = {
        "email": "test_investor@example.com", # Identical
        "password": "secure_password_abcde",
        "first_name": "Cloned",
        "last_name": "Investor"
    }
    response = auth_client.post("/api/auth/register", json=payload)
    assert response.status_code == 400
    assert response.json()["detail"] == "User already registered with this email address."


def test_user_login_success(auth_client):
    """
    Authenticates valid credential pairs and returns active JWTs plus HttpOnly headers.
    """
    payload = {
        "email": "test_investor@example.com",
        "password": "secure_password_9923"
    }
    response = auth_client.post("/api/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"
    
    # Assert HttpOnly cookies are set
    cookies = response.cookies
    assert "access_token" in cookies
    assert "refresh_token" in cookies
    assert "csrf_token" in cookies


def test_user_login_invalid_password(auth_client):
    """
    Rejects unauthorized connection attempts.
    """
    payload = {
        "email": "test_investor@example.com",
        "password": "wrong_incorrect_password"
    }
    response = auth_client.post("/api/auth/login", json=payload)
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


def test_get_me_protected_route(auth_client):
    """
    Confirms bearer tokens unlock authenticated hydration context info.
    """
    # 1. Login to get token
    login_res = auth_client.post("/api/auth/login", json={
        "email": "test_investor@example.com",
        "password": "secure_password_9923"
    })
    token = login_res.json()["access_token"]
    
    # 2. Call /me with authorization token
    headers = {"Authorization": f"Bearer {token}"}
    me_res = auth_client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "test_investor@example.com"
    assert me_res.json()["preferences"]["risk_profile"] == "AGGRESSIVE"


def test_update_preferences(auth_client):
    """
    Confirms preferences endpoints serialize and store adjusted thresholds.
    """
    login_res = auth_client.post("/api/auth/login", json={
        "email": "test_investor@example.com",
        "password": "secure_password_9923"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    
    # Update settings
    pref_payload = {
        "alert_preferences": '{"email": false, "sms": true}',
        "risk_profile": "CONSERVATIVE"
    }
    update_res = auth_client.put("/api/auth/me/preferences", json=pref_payload, headers=headers)
    assert update_res.status_code == 200
    assert update_res.json()["risk_profile"] == "CONSERVATIVE"
    assert '"sms": true' in update_res.json()["alert_preferences"]


def test_user_logout_success(auth_client):
    """
    Tests session revocation and clears cookies.
    """
    login_res = auth_client.post("/api/auth/login", json={
        "email": "test_investor@example.com",
        "password": "secure_password_9923"
    })
    cookies = login_res.cookies
    
    # Logout using set cookies
    logout_res = auth_client.post("/api/auth/logout", cookies=cookies)
    assert logout_res.status_code == 200
    assert logout_res.json()["detail"] == "Logged out successfully. All sessions revoked."
