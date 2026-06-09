# backend/models/models.py
from datetime import datetime
from sqlalchemy import (
    Column, String, Boolean, DateTime, Date, Numeric, Float, ForeignKey, Text, Index
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import declarative_base, relationship
import uuid

Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), default="USER", nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    deleted_at = Column(DateTime(timezone=True), default=None)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    source_system = Column(String(100), default="web_signup_portal", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationships
    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    watchlists = relationship("Watchlist", back_populates="user", cascade="all, delete-orphan")
    preferences = relationship("UserPreferences", back_populates="user", uselist=False, cascade="all, delete-orphan")
    refresh_tokens = relationship("RefreshToken", back_populates="user", cascade="all, delete-orphan")
    sessions = relationship("UserSession", back_populates="user", cascade="all, delete-orphan")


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
    source_system = Column(String(100), default="kyc_system", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="profile")


class AMCDirectory(Base):
    __tablename__ = "amc_directory"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    amc_code = Column(String(50), nullable=False, unique=True, index=True)
    name = Column(String(255), nullable=False)
    registration_num = Column(String(100), unique=True)
    website = Column(String(255))
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    source_system = Column(String(100), default="amfi_extractor", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationships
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
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    source_system = Column(String(100), default="amfi_extractor", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationships
    amc = relationship("AMCDirectory", back_populates="funds")
    nav_history = relationship("NAVHistory", back_populates="scheme", cascade="all, delete-orphan")
    holdings = relationship("FundHolding", back_populates="scheme", cascade="all, delete-orphan")


class NAVHistory(Base):
    __tablename__ = "nav_history"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scheme_id = Column(UUID(as_uuid=True), ForeignKey("mutual_fund_schemes.id", ondelete="CASCADE"), nullable=False)
    nav_date = Column(Date, nullable=False, index=True)
    nav_value = Column(Numeric(12, 4), nullable=False)
    source_system = Column(String(100), default="amfi_extractor", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationships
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
    source_system = Column(String(100), default="cams_kfin_ingest", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    scheme = relationship("MutualFundScheme", back_populates="holdings")


class Watchlist(Base):
    __tablename__ = "watchlists"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="watchlists")


class SEBIUpdates(Base):
    __tablename__ = "sebi_updates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    circular_id = Column(String(150), unique=True, nullable=False, index=True)
    publish_date = Column(Date, nullable=False, index=True)
    title = Column(Text, nullable=False)
    category = Column(String(100), default="Mutual Funds", index=True)
    extracted_summary = Column(Text)
    regulatory_impact_level = Column(String(50), index=True)  # e.g., HIGH, MEDIUM, LOW
    compliance_deadline = Column(Date)
    source_system = Column(String(100), default="sebi_portal_scraper", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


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
    status = Column(String(50), index=True)  # e.g., OPEN, CLOSED, UPCOMING
    source_system = Column(String(100), default="ipo_news_feeds", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


class NFOTracker(Base):
    __tablename__ = "nfo_tracker"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    amc_name = Column(String(255))
    scheme_name = Column(String(255))
    category = Column(String(100), index=True)
    open_date = Column(Date, index=True)
    close_date = Column(Date)
    source_system = Column(String(100), default="nfo_extractor", nullable=False)
    ingestion_timestamp = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)


class UserPreferences(Base):
    __tablename__ = "user_preferences"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    alert_preferences = Column(Text, default="{}", nullable=False)
    portfolio_settings = Column(Text, default="{}", nullable=False)
    risk_profile = Column(String(50), default="MODERATE", nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="preferences")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token = Column(String(512), nullable=False, unique=True, index=True)
    is_revoked = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="refresh_tokens")


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ip_address = Column(String(45))
    user_agent = Column(Text)
    is_active = Column(Boolean, default=True, nullable=False)
    login_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    last_activity_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="sessions")


class AMCScore(Base):
    __tablename__ = "amc_scores"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    amc_id = Column(UUID(as_uuid=True), ForeignKey("amc_directory.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    overall_score = Column(Float, nullable=False)
    performance_score = Column(Float, nullable=False)
    risk_adjusted_score = Column(Float, nullable=False)
    manager_stability_score = Column(Float, nullable=False)
    expense_score = Column(Float, nullable=False)
    aum_growth_score = Column(Float, nullable=False)
    pros = Column(Text, default="[]", nullable=False)  # Stores JSON list string of pros
    cons = Column(Text, default="[]", nullable=False)  # Stores JSON list string of cons
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    amc = relationship("AMCDirectory")

