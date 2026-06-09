# etl/models/database.py
from datetime import datetime, date
from typing import List, Optional
from sqlalchemy import (
    Column, Integer, String, Float, ForeignKey, DateTime, Date, Numeric, Text, UniqueConstraint, Index
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

class AMCDirectory(Base):
    """
    Directory listing of Asset Management Companies (AMCs) registered with SEBI.
    """
    __tablename__ = "amc_directory"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    amc_code = Column(String(50), nullable=False, unique=True, index=True) # e.g. "SBIMF", "HDFCMF"
    name = Column(String(255), nullable=False)
    registration_num = Column(String(100), unique=True, nullable=True) # SEBI Reg No.
    sponsor_name = Column(String(255), nullable=True)
    trustee_name = Column(String(255), nullable=True)
    incorporation_date = Column(Date, nullable=True)
    website = Column(String(255), nullable=True)
    
    # Audit Trackers
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    funds = relationship("MutualFund", back_populates="amc")
    aum_records = relationship("AMCAUMHistory", back_populates="amc")


class MutualFund(Base):
    """
    Registry of unique schemes (Mutual Funds).
    """
    __tablename__ = "mutual_funds"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    scheme_code = Column(String(50), unique=True, nullable=False, index=True) # AMFI Scheme Code (e.g. "119598")
    amc_id = Column(Integer, ForeignKey("amc_directory.id"), nullable=False)
    
    isin_growth = Column(String(12), index=True, nullable=True) # ISIN Growth (e.g. "INF200K01018")
    isin_div_reinvest = Column(String(12), index=True, nullable=True) # ISIN Dividend Reinvestment
    isin_div_payout = Column(String(12), index=True, nullable=True) # ISIN Dividend Payout
    
    scheme_name = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False) # e.g. "Equity-Large Cap", "Debt-Liquid"
    sub_category = Column(String(100), nullable=True)
    scheme_type = Column(String(50), nullable=False) # Open-Ended, Close-Ended
    
    launch_date = Column(Date, nullable=True)
    benchmark_name = Column(String(255), nullable=True)
    expense_ratio = Column(Float, nullable=True) # Latest expense ratio %
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    amc = relationship("AMCDirectory", back_populates="funds")
    nav_history = relationship("NAVHistory", back_populates="fund", cascade="all, delete-orphan")
    holdings = relationship("FundHolding", back_populates="fund", cascade="all, delete-orphan")
    managers = relationship("FundManagerHistory", back_populates="fund", cascade="all, delete-orphan")


class NAVHistory(Base):
    """
    Aggregates daily Net Asset Value (NAV) details compiled from AMFI.
    Optimized with indexes to support quick trend querying.
    """
    __tablename__ = "nav_history"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"), nullable=False)
    nav_date = Column(Date, nullable=False, index=True)
    nav_value = Column(Numeric(12, 4), nullable=False) # Precise NAV e.g., 102.4532
    repurchase_price = Column(Numeric(12, 4), nullable=True)
    sale_price = Column(Numeric(12, 4), nullable=True)
    
    # Ingestion & Data Lineage Metadata
    ingestion_source = Column(String(100), default="AMFI_FEED")
    lineage_timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    checksum = Column(String(64), nullable=False) # SHA256 checksum of raw record string

    __table_args__ = (
        UniqueConstraint("fund_id", "nav_date", name="uq_fund_nav_date"),
        Index("idx_fund_date_nav", "fund_id", "nav_date"),
    )

    fund = relationship("MutualFund", back_populates="nav_history")


class FundHolding(Base):
    """
    Portfolio snapshot of fund holdings updated monthly from CAMS/KFintech aggregation.
    """
    __tablename__ = "fund_holdings"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"), nullable=False)
    holding_date = Column(Date, nullable=False, index=True) # Monthly report date e.g., 2026-05-31
    
    company_name = Column(String(255), nullable=False)
    security_isin = Column(String(12), nullable=True, index=True) # ISIN of holding company
    exchange_ticker = Column(String(50), nullable=True) # NSE/BSE Ticker
    
    weight_percentage = Column(Float, nullable=False) # e.g. 8.45 for 8.45%
    sectors_classification = Column(String(150), nullable=True) # e.g. "Financial Services"
    quantity_held = Column(Numeric(20, 2), nullable=True)
    market_value_inr = Column(Numeric(18, 2), nullable=True)
    
    # Metadata Trackers
    ingestion_source = Column(String(100), default="CAMS_PORFTOLIO")
    lineage_timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    checksum = Column(String(64), nullable=False)

    __table_args__ = (
        UniqueConstraint("fund_id", "holding_date", "company_name", name="uq_fund_holding_security"),
    )

    fund = relationship("MutualFund", back_populates="holdings")


class FundManagerHistory(Base):
    """
    Tracks tenure, AMC context, and benchmark beating parameters of Fund Managers.
    """
    __tablename__ = "fund_manager_history"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"), nullable=False)
    manager_name = Column(String(150), nullable=False, index=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True) # Null refers to actively managing the fund
    
    bio_summary = Column(Text, nullable=True)
    average_tenure_months = Column(Float, nullable=True)
    past_performance_index = Column(Float, nullable=True) # Score index
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    fund = relationship("MutualFund", back_populates="managers")


class IPOTracker(Base):
    """
    Tracks Indian IPO issues, bid ranges, listings, subscription rates, and Grey Market Premium (GMP).
    """
    __tablename__ = "ipo_tracker"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    company_name = Column(String(255), nullable=False)
    symbol = Column(String(50), nullable=True, unique=True)
    issue_size_cores = Column(Float, nullable=True) # Size in INR Crores (e.g. 5300.0)
    price_band_min = Column(Numeric(10, 2), nullable=True)
    price_band_max = Column(Numeric(10, 2), nullable=True)
    
    open_date = Column(Date, nullable=True)
    close_date = Column(Date, nullable=True)
    listing_date = Column(Date, nullable=True)
    
    subscription_times = Column(Float, nullable=True) # Cumulative oversubscription e.g. 42.5
    retail_oversubscription = Column(Float, nullable=True)
    qib_oversubscription = Column(Float, nullable=True)
    gmp_approx = Column(Float, nullable=True) # Latest estimated Grey Market Premium (INR)
    status = Column(String(50), default="Upcoming") # Upcoming, Open, Closed, Listed
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class NFOTracker(Base):
    """
    New Fund Offers (NFOs) tracking for early-bird mutual funds.
    """
    __tablename__ = "nfo_tracker"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    amc_name = Column(String(255), nullable=False)
    scheme_name = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False)
    
    open_date = Column(Date, nullable=False)
    close_date = Column(Date, nullable=False)
    allotment_date = Column(Date, nullable=True)
    
    min_subscription_amount = Column(Numeric(12, 2), default=5000.00)
    fund_manager = Column(String(150), nullable=True)
    benchmark_name = Column(String(255), nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class SEBIUpdates(Base):
    """
    Stores audited metadata of SEBI circular updates, guidelines, and PDF digests.
    """
    __tablename__ = "sebi_updates"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    circular_id = Column(String(150), unique=True, nullable=False, index=True) # SEBI Circular Reference Key
    publish_date = Column(Date, nullable=False, index=True)
    title = Column(Text, nullable=False)
    category = Column(String(100), default="Mutual Funds") # Mutual Funds, Corporations, FPI, Insider Trading
    source_pdf_url = Column(String(512), nullable=True)
    
    extracted_summary = Column(Text, nullable=True) # LLM generated/RAG digestible short insights
    regulatory_impact_level = Column(String(50), default="Medium") # Low, Medium, High, Critical
    compliance_deadline = Column(Date, nullable=True)
    
    checksum = Column(String(64), nullable=False) # SHA256 of text/PDF content
    lineage_timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)


class AMCAUMHistory(Base):
    """
    Historical record of quarterly/monthly Average Assets Under Management (AAUM) per AMC.
    """
    __tablename__ = "amc_aum_history"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    amc_id = Column(Integer, ForeignKey("amc_directory.id"), nullable=False)
    reporting_date = Column(Date, nullable=False, index=True) # e.g. 2026-03-31
    
    average_aum_crores = Column(Numeric(15, 2), nullable=False) # INR Crores
    equity_aum_percentage = Column(Float, nullable=True) # Percentage allocation
    debt_aum_percentage = Column(Float, nullable=True)
    hybrid_aum_percentage = Column(Float, nullable=True)
    
    checksum = Column(String(64), nullable=False)
    lineage_timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        UniqueConstraint("amc_id", "reporting_date", name="uq_amc_reporting_date"),
    )

    amc = relationship("AMCDirectory", back_populates="aum_records")
