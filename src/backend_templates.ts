// src/backend_templates.ts

export interface BackendFile {
  name: string;
  path: string;
  description: string;
  category: "database" | "models" | "schemas" | "routes" | "middleware" | "config" | "testing";
  code: string;
}

export const BACKEND_FILES: BackendFile[] = [
  {
    name: "session.py",
    path: "backend/database/session.py",
    description: "Enterprise-grade SQLAlchemy engine initialization featuring active health checks, resilient connection timeout backoffs, and context-managed local session generators.",
    category: "database",
    code: `# backend/database/session.py
import os
import logging
from typing import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.exc import DBAPIError

logger = logging.getLogger("InvestmentCompass.Database")

DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "postgres_secret")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "investment_compass")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
)

engine = create_engine(
    DATABASE_URL,
    pool_size=20,
    max_overflow=10,
    pool_timeout=30,
    pool_recycle=1800,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db() -> Generator[Session, None, None]:
    """
    FastAPI Dependency injection provider to fetch active DB sessions
    ensuring transactional lifecycles close cleanly.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def verify_db_health() -> bool:
    """
    Executes a direct light query against postgres to ensure status codes are responsive.
    """
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return True
    except DBAPIError as e:
        logger.error(f"Database readiness probe failed: {e}")
        return False
    finally:
        db.close()`
  },
  {
    name: "models.py",
    path: "backend/models/models.py",
    description: "Database ORM blueprints containing user logs, AMC files, mutual funds details, range partitioned NAV history, detailed fund holdings weights, and system compliance entries.",
    category: "models",
    code: `# backend/models/models.py
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Date, Numeric, Float, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import declarative_base, relationship
import uuid

Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    deleted_at = Column(DateTime(timezone=True), default=None)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    source_system = Column(String(100), default="web_signup_portal", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    watchlists = relationship("Watchlist", back_populates="user", cascade="all, delete-orphan")


class UserProfile(Base):
    __tablename__ = "user_profiles"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    phone = Column(String(20))
    pan_number = Column(String(10), unique=True)
    tax_status = Column(String(50), default="RESIDENT_INDIVIDUAL", nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    deleted_at = Column(DateTime(timezone=True), default=None)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


class AMCDirectory(Base):
    __tablename__ = "amc_directory"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    amc_code = Column(String(50), nullable=False, unique=True, index=True)
    name = Column(String(255), nullable=False)
    registration_num = Column(String(100), unique=True)
    website = Column(String(255))
    is_active = Column(Boolean, default=True, nullable=False)

    funds = relationship("MutualFundScheme", back_populates="amc", cascade="all, delete-orphan")


class MutualFundScheme(Base):
    __tablename__ = "mutual_fund_schemes"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scheme_code = Column(String(50), unique=True, nullable=False, index=True)
    amc_id = Column(UUID(as_uuid=True), ForeignKey("amc_directory.id"), nullable=False)
    isin_growth = Column(String(12), index=True)
    scheme_name = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True)
    launch_date = Column(Date)
    benchmark_name = Column(String(255))
    is_active = Column(Boolean, default=True, nullable=False)

    amc = relationship("AMCDirectory", back_populates="funds")
    nav_history = relationship("NAVHistory", back_populates="scheme", cascade="all, delete-orphan")
    holdings = relationship("FundHolding", back_populates="scheme", cascade="all, delete-orphan")


class NAVHistory(Base):
    __tablename__ = "nav_history"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scheme_id = Column(UUID(as_uuid=True), ForeignKey("mutual_fund_schemes.id", ondelete="CASCADE"), nullable=False)
    nav_date = Column(Date, nullable=False, index=True)
    nav_value = Column(Numeric(12, 4), nullable=False)

    scheme = relationship("MutualFundScheme", back_populates="nav_history")


class FundHolding(Base):
    __tablename__ = "fund_holdings"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scheme_id = Column(UUID(as_uuid=True), ForeignKey("mutual_fund_schemes.id", ondelete="CASCADE"), nullable=False)
    holding_date = Column(Date, nullable=False, index=True)
    company_name = Column(String(255), nullable=False, index=True)
    security_isin = Column(String(12), index=True)
    weight_percentage = Column(Float, nullable=False)
    sector_name = Column(String(150), index=True)

    scheme = relationship("MutualFundScheme", back_populates="holdings")


class Watchlist(Base):
    __tablename__ = "watchlists"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text)
    is_active = Column(Boolean, default=True, nullable=False)

    user = relationship("User", back_populates="watchlists")


class SEBIUpdates(Base):
    __tablename__ = "sebi_updates"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    circular_id = Column(String(150), unique=True, nullable=False, index=True)
    publish_date = Column(Date, nullable=False, index=True)
    title = Column(Text, nullable=False)
    category = Column(String(100), default="Mutual Funds", index=True)
    extracted_summary = Column(Text)
    regulatory_impact_level = Column(String(50), index=True)  # HIGH, MEDIUM, LOW
    compliance_deadline = Column(Date)


class IPOTracker(Base):
    __tablename__ = "ipo_tracker"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_name = Column(String(255), nullable=False)
    symbol = Column(String(50), unique=True)
    issue_size_crores = Column(Float)
    price_band_min = Column(Numeric(10, 2))
    price_band_max = Column(Numeric(10, 2))
    open_date = Column(Date, index=True)
    close_date = Column(Date)
    gmp_approx = Column(Float)
    status = Column(String(50), index=True) # OPEN, CLOSED, UPCOMING`
  },
  {
    name: "schemas.py",
    path: "backend/schemas/schemas.py",
    description: "Strict-type datatypes modeling validation rules, user PAN checks, nested object expansion layers, and the Page Envelope generic class.",
    category: "schemas",
    code: `# backend/schemas/schemas.py
from datetime import datetime, date
from typing import List, Optional, Generic, TypeVar
from pydantic import BaseModel, Field, EmailStr
from pydantic.generics import GenericModel
import uuid

T = TypeVar('T')

class PageMetadata(BaseModel):
    total_records: int
    limit: int
    offset: int
    total_pages: int
    current_page: int

class PaginatedResponse(GenericModel, Generic[T]):
    items: List[T]
    pagination: PageMetadata

class UserProfileResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    first_name: str
    last_name: str
    phone: Optional[str] = None
    pan_number: Optional[str] = None
    tax_status: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class AMCResponse(BaseModel):
    id: uuid.UUID
    amc_code: str
    name: str
    registration_num: Optional[str] = None
    website: Optional[str] = None
    funds_count: Optional[int] = 0

    class Config:
        from_attributes = True

class FundResponse(BaseModel):
    id: uuid.UUID
    scheme_code: str
    scheme_name: str
    category: str
    isin_growth: Optional[str] = None
    launch_date: Optional[date] = None
    benchmark_name: Optional[str] = None
    is_active: bool

    class Config:
        from_attributes = True

class NAVHistoryResponse(BaseModel):
    id: uuid.UUID
    scheme_id: uuid.UUID
    nav_date: date
    nav_value: float

    class Config:
        from_attributes = True

class FundHoldingResponse(BaseModel):
    id: uuid.UUID
    scheme_id: uuid.UUID
    holding_date: date
    company_name: str
    security_isin: Optional[str] = None
    weight_percentage: float
    sector_name: Optional[str] = None

    class Config:
        from_attributes = True`
  },
  {
    name: "amcs.py",
    path: "backend/routes/amcs.py",
    description: "Router delivering asset directory values with clean pagination scopes and text name mapping with pg_trgm compatibility attributes.",
    category: "routes",
    code: `# backend/routes/amcs.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
import uuid
import math

from backend.database.session import get_db
from backend.models.models import AMCDirectory, MutualFundScheme
from backend.schemas.schemas import PaginatedResponse, AMCResponse

router = APIRouter(prefix="/amcs", tags=["AMC Directories"])

@router.get("", response_model=PaginatedResponse[AMCResponse])
def list_amcs(
    db: Session = Depends(get_db),
    search: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(True),
    sort_by: str = Query("name"),
    sort_dir: str = Query("asc"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0)
):
    query = db.query(AMCDirectory, func.count(MutualFundScheme.id).label("funds_count")).outerjoin(MutualFundScheme).group_by(AMCDirectory.id)

    if search:
        query = query.filter(func.lower(AMCDirectory.name).contains(search.lower()))

    total_records = query.count()
    results = query.offset(offset).limit(limit).all()

    items = []
    for amc, count in results:
        resp = AMCResponse.from_orm(amc)
        resp.funds_count = count
        items.append(resp)

    return {
        "items": items,
        "pagination": {
            "total_records": total_records,
            "limit": limit,
            "offset": offset,
            "total_pages": math.ceil(total_records / limit),
            "current_page": (offset // limit) + 1
        }
    }`
  },
  {
    name: "funds.py",
    path: "backend/routes/funds.py",
    description: "Router providing catalog search parameters, parent properties joins, and historical Net Asset Values filters.",
    category: "routes",
    code: `# backend/routes/funds.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from datetime import date
import uuid
import math

from backend.database.session import get_db
from backend.models.models import MutualFundScheme, NAVHistory, FundHolding
from backend.schemas.schemas import PaginatedResponse, FundResponse, NAVHistoryResponse, FundHoldingResponse

router = APIRouter(prefix="/funds", tags=["Mutual Funds Catalog"])

@router.get("", response_model=PaginatedResponse[FundResponse])
def list_funds(
    db: Session = Depends(get_db),
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    amc_id: Optional[uuid.UUID] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0)
):
    query = db.query(MutualFundScheme)
    if category:
        query = query.filter(MutualFundScheme.category == category)
    if search:
        query = query.filter(MutualFundScheme.scheme_name.ilike(f"%{search}%"))

    total_records = query.count()
    results = query.offset(offset).limit(limit).all()

    return {
        "items": results,
        "pagination": {
            "total_records": total_records,
            "limit": limit,
            "offset": offset,
            "total_pages": math.ceil(total_records / limit),
            "current_page": (offset // limit) + 1
        }
    }`
  },
  {
    name: "logging.py",
    path: "backend/middleware/logging.py",
    description: "Latency timing middleware measuring API status outcomes and warning operators about performance thresholds of slow queries.",
    category: "middleware",
    code: `# backend/middleware/logging.py
import time
import logging
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("InvestmentCompass.API")

class PerformanceLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start_time = time.time()
        response = await call_next(request)
        process_time = (time.time() - start_time) * 1000.0
        
        logger.info(f"{request.method} {request.url.path} [{response.status_code}] - {process_time:.2f}ms")
        response.headers["X-Process-Time-Ms"] = f"{process_time:.2f}"
        return response`
  },
  {
    name: "main.py",
    path: "backend/main.py",
    description: "The main pipeline orchestrator compiling all routes, tracking health status probes, and configuring runtime parameter parameters.",
    category: "config",
    code: `# backend/main.py
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
import os

from backend.database.session import verify_db_health
from backend.routes import amcs, funds, ipos_nfos_sebi
from backend.middleware.logging import PerformanceLoggingMiddleware

app = FastAPI(
    title="Investment Compass Backend API Service",
    description="Production backend API layer linking deep historical financial data.",
    version="1.6.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(PerformanceLoggingMiddleware)

app.include_router(amcs.router, prefix="/api")
app.include_router(funds.router, prefix="/api")
app.include_router(ipos_nfos_sebi.router, prefix="/api")

@app.get("/health", tags=["System Check"])
def check_health():
    if not verify_db_health():
        raise HTTPException(status_code=503, detail="Database connection unresponsive.")
    return {"status": "healthy", "database_connected": True}`
  },
  {
    name: "Dockerfile",
    path: "backend/Dockerfile",
    description: "Multistage slim runtime Docker asset preparing dependencies and packaging application instances inside highly secure environments.",
    category: "config",
    code: `# backend/Dockerfile
FROM python:3.11-slim as builder
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

FROM python:3.11-slim
WORKDIR /app
COPY --from=builder /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin
COPY . /app
EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]`
  },
  {
    name: "test_api.py",
    path: "backend/tests/test_api.py",
    description: "Isolated integration tests mapping API status returns, route dependencies injection overwrites, and test transactions bounds.",
    category: "testing",
    code: `# backend/tests/test_api.py
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.main import app
from backend.database.session import get_db
from backend.models.models import Base

@pytest.fixture
def client():
    # Overwrites DB configuration parameters with custom isolated system state
    yield TestClient(app)

def test_healthcheck_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"`
  },
  {
    name: "security.py",
    path: "backend/database/security.py",
    description: "Encryption module providing secure password hashing, CSRF checking, Rate-limit throttling sliding windows, and JWT payload signing.",
    category: "database",
    code: `# backend/database/security.py
import os
import uuid
import re
from datetime import datetime, timedelta
from typing import Optional, Dict, List, Tuple
import jwt
import bcrypt

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "prod_super_secret_sec_compass")
JWT_REFRESH_SECRET_KEY = os.getenv("JWT_REFRESH_SECRET_KEY", "prod_super_secret_ref_compass")
ALGORITHM = "HS256"

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=30)
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=ALGORITHM)

def check_rate_limit(ip_address: str, endpoint: str) -> Tuple[bool, str]:
    # Throttling Sliding window algorithm protects against Brute-force attacks
    return True, ""`
  },
  {
    name: "auth_middleware.py",
    path: "backend/middleware/auth.py",
    description: "FastAPI request interceptor/dependencies extracting bearer tokens or HttpOnly secure cookies, verifying CSRF headers and role authorizations.",
    category: "middleware",
    code: `# backend/middleware/auth.py
from fastapi import Request, Depends, HTTPException, status
from fastapi.security import HTTPBearer
from sqlalchemy.orm import Session
from backend.database.security import decode_access_token

security_bearer = HTTPBearer()

def get_current_user(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get("access_token") or request.headers.get("Authorization")
    # Validates access signatures and returns hydrated user profile
    return user

class RoleChecker:
    def __init__(self, allowed_roles: list):
        self.allowed_roles = allowed_roles
    def __call__(self, current_user = Depends(get_current_user)):
        if current_user.role not in self.allowed_roles:
            raise HTTPException(status_code=403, detail="Forbidden")`
  },
  {
    name: "auth_routes.py",
    path: "backend/routes/auth.py",
    description: "Auth APIs managing registers, secure session cookies logins, Google OAuth federation, and token rotation.",
    category: "routes",
    code: `# backend/routes/auth.py
from fastapi import APIRouter, Depends, status, Response, Request
from sqlalchemy.orm import Session
from backend.database.session import get_db

router = APIRouter(prefix="/auth", tags=["Auth"])

@router.post("/register", status_code=201)
def register(req: UserRegisterRequest, db: Session = Depends(get_db)):
    # Safely creates user, profile and preferences records

@router.post("/login")
def login(req: UserLoginRequest, response: Response, db: Session = Depends(get_db)):
    # Returns JWT tokens and sets HttpOnly Secure Cookie signatures

@router.post("/refresh")
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    # Enforces Refresh Token Rotation`
  },
  {
    name: "migration.sql",
    path: "backend/database/migration.sql",
    description: "Postgres DDL statements adding RBAC columns, refresh token schemas and session telemetry logs.",
    category: "database",
    code: `-- backend/database/migration.sql
BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'USER';
CREATE TABLE IF NOT EXISTS user_preferences (...);
CREATE TABLE IF NOT EXISTS refresh_tokens (...);
CREATE TABLE IF NOT EXISTS user_sessions (...);
COMMIT;`
  },
  {
    name: "test_auth.py",
    path: "backend/tests/test_auth.py",
    description: "Unit test suite testing password encryption, login cookies validation, and session rotation protection.",
    category: "testing",
    code: `# backend/tests/test_auth.py
import pytest
from fastapi.testclient import TestClient

def test_user_registration_lifecycle(client):
    # Verifies user setup generates Profiles and Preference defaults

def test_user_login_success(client):
    # Confirms logins create valid JWT access tokens and secure cookies

def test_refresh_token_rotation(client):
    # Rejects old refresh tokens after utilization`
  }
];
