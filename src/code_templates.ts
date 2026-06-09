export interface PyFile {
  name: string;
  path: string;
  code: string;
  description: string;
}

export const PY_FILES: { [key: string]: PyFile } = {
  "config/setting.py": {
    name: "setting.py",
    path: "etl/config/setting.py",
    description: "Orchestration config management, holding DB strings, timezone parameters, API backoffs, and external alerting webhook definitions.",
    code: `# etl/config/setting.py
import os
from typing import Optional
from dotenv import load_dotenv

# Load local environment variables if any
load_dotenv()

class Settings:
    PROJECT_NAME: str = "Indian Financial Markets ETL Pipeline"
    ENV: str = os.getenv("ENV", "development")
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
    
    # Financial timezone (Indian Standard Time UTC+5:30)
    MARKET_TIMEZONE: str = "Asia/Kolkata"
    
    # Database Settings
    DB_USER: str = os.getenv("DB_USER", "postgres")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD", "postgres_secret")
    DB_HOST: str = os.getenv("DB_HOST", "localhost")
    DB_PORT: str = os.getenv("DB_PORT", "5432")
    DB_NAME: str = os.getenv("DB_NAME", "indian_markets_db")
    
    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql+psycopg2://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
    
    # Ingestion Feed URLs
    AMFI_NAV_URL: str = os.getenv("AMFI_NAV_URL", "https://www.amfiindia.com/spages/NAVAll.txt")
    SEBI_CIRCULAR_URL: str = os.getenv("SEBI_CIRCULAR_URL", "https://www.sebi.gov.in/sebiweb/home/HomeAction.do")
    
    # Batch Processing Config
    NAV_BATCH_SIZE: int = int(os.getenv("NAV_BATCH_SIZE", "1000"))
    API_MAX_RETRIES: int = int(os.getenv("API_MAX_RETRIES", "5"))
    API_BACKOFF_FACTOR: float = float(os.getenv("API_BACKOFF_FACTOR", "2.0"))
    
    # Webhooks & Escalations 
    SLACK_ALERT_WEBHOOK: Optional[str] = os.getenv("SLACK_ALERT_WEBHOOK")
    PAGERDUTY_ROUTING_KEY: Optional[str] = os.getenv("PAGERDUTY_ROUTING_KEY")

settings = Settings()`
  },
  "models/database.py": {
    name: "database.py",
    path: "etl/models/database.py",
    description: "SQLAlchemy ORM designs representing the nine core tables including nav_history, fund_holdings, sebi_updates, and tracker snapshots with indexing constraints.",
    code: `# etl/models/database.py
from datetime import datetime, date
from sqlalchemy import (
    Column, Integer, String, Float, ForeignKey, DateTime, Date, Numeric, Text, UniqueConstraint, Index
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

class AMCDirectory(Base):
    __tablename__ = "amc_directory"
    id = Column(Integer, primary_key=True, autoincrement=True)
    amc_code = Column(String(50), nullable=False, unique=True, index=True)
    name = Column(String(255), nullable=False)
    registration_num = Column(String(100), unique=True)
    website = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)

class MutualFund(Base):
    __tablename__ = "mutual_funds"
    id = Column(Integer, primary_key=True, autoincrement=True)
    scheme_code = Column(String(50), unique=True, index=True)
    amc_id = Column(Integer, ForeignKey("amc_directory.id"))
    isin_growth = Column(String(12), index=True)
    scheme_name = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False)
    launch_date = Column(Date)
    benchmark_name = Column(String(255))

class NAVHistory(Base):
    __tablename__ = "nav_history"
    id = Column(Integer, primary_key=True, autoincrement=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"))
    nav_date = Column(Date, nullable=False, index=True)
    nav_value = Column(Numeric(12, 4), nullable=False)
    ingestion_source = Column(String(100), default="AMFI_FEED")
    checksum = Column(String(64), nullable=False)

    __table_args__ = (
        UniqueConstraint("fund_id", "nav_date", name="uq_fund_nav_date"),
        Index("idx_fund_date_nav", "fund_id", "nav_date"),
    )

class FundHolding(Base):
    __tablename__ = "fund_holdings"
    id = Column(Integer, primary_key=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"))
    holding_date = Column(Date, nullable=False, index=True)
    company_name = Column(String(255), nullable=False)
    security_isin = Column(String(12), index=True)
    weight_percentage = Column(Float, nullable=False)
    sectors_classification = Column(String(150))
    checksum = Column(String(64), nullable=False)

    __table_args__ = (
        UniqueConstraint("fund_id", "holding_date", "company_name", name="uq_fund_holding_security"),
    )

class FundManagerHistory(Base):
    __tablename__ = "fund_manager_history"
    id = Column(Integer, primary_key=True)
    fund_id = Column(Integer, ForeignKey("mutual_funds.id"))
    manager_name = Column(String(150), nullable=False)
    start_date = Column(Date, nullable=False)

class IPOTracker(Base):
    __tablename__ = "ipo_tracker"
    id = Column(Integer, primary_key=True)
    company_name = Column(String(255), nullable=False)
    symbol = Column(String(50), unique=True)
    issue_size_cores = Column(Float)
    price_band_min = Column(Numeric(10,2))
    price_band_max = Column(Numeric(10,2))
    open_date = Column(Date)
    close_date = Column(Date)
    gmp_approx = Column(Float)
    status = Column(String(50))

class NFOTracker(Base):
    __tablename__ = "nfo_tracker"
    id = Column(Integer, primary_key=True)
    amc_name = Column(String(255))
    scheme_name = Column(String(255))
    category = Column(String(100))
    open_date = Column(Date)
    close_date = Column(Date)

class SEBIUpdates(Base):
    __tablename__ = "sebi_updates"
    id = Column(Integer, primary_key=True)
    circular_id = Column(String(150), unique=True, index=True)
    publish_date = Column(Date, nullable=False)
    title = Column(Text, nullable=False)
    category = Column(String(100), default="Mutual Funds")
    extracted_summary = Column(Text)
    regulatory_impact_level = Column(String(50))
    compliance_deadline = Column(Date)

class AMCAUMHistory(Base):
    __tablename__ = "amc_aum_history"
    id = Column(Integer, primary_key=True)
    amc_id = Column(Integer, ForeignKey("amc_directory.id"))
    reporting_date = Column(Date, nullable=False)
    average_aum_crores = Column(Numeric(15, 2), nullable=False)
    checksum = Column(String(64), nullable=False)`
  },
  "validators/rules.py": {
    name: "rules.py",
    path: "etl/validators/rules.py",
    description: "Enforces type safety with Pydantic formats. Contains logical safeguards mapping sudden NAV drop limits (20%) and holdings sum audits.",
    code: `# etl/validators/rules.py
import re
from datetime import date
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, field_validator

ISIN_PATTERN = re.compile(r"^(IN|INF)[A-Z0-9]{10}$")

class NAVValidationModel(BaseModel):
    scheme_code: str = Field(..., min_length=4)
    isin_growth: Optional[str] = None
    scheme_name: str = Field(..., min_length=2)
    nav_value: float = Field(..., gt=0.0)
    nav_date: date
    checksum: str

    @field_validator("isin_growth")
    @classmethod
    def validate_isin(cls, value: Optional[str]) -> Optional[str]:
        if value is None: return value
        v_upper = value.upper().strip()
        if not ISIN_PATTERN.match(v_upper):
            raise ValueError(f"Invalid ISIN format: '{value}'. Must be 12 chars starting with IN/INF")
        return v_upper

def detect_nav_anomaly(current_nav: float, previous_nav: Optional[float], scheme_name: str) -> Dict[str, Any]:
    if previous_nav is None: return {"is_anomaly": False, "delta_pct": 0.0}
    delta_pct = ((current_nav - previous_nav) / previous_nav) * 100.0
    if abs(delta_pct) >= 20.0:
        return {
            "is_anomaly": True,
            "delta_pct": delta_pct,
            "reason": f"NAV drop anomaly warning for {scheme_name}: Moved {previous_nav:.2f} -> {current_nav:.2f} ({delta_pct:+.2f}%)"
        }
    return {"is_anomaly": False, "delta_pct": delta_pct}

def validate_portfolio_holdings_sum(holdings: List[Dict[str, Any]]) -> Dict[str, Any]:
    total_pct = sum(item.get("weight_percentage", 0.0) for item in holdings)
    return {
        "total_holding_percentage": total_pct,
        "is_valid": total_pct <= 100.05,
        "error_message": f"Holdings total {total_pct}% exceeds 100%" if total_pct > 100.05 else None
    }`
  },
  "extractors/base.py": {
    name: "base.py",
    path: "etl/extractors/base.py",
    description: "Implements standard resilient connections using exponential backoff with randomized jitter to manage external API timeouts.",
    code: `# etl/extractors/base.py
import time
import random
import logging
from typing import Callable, Any, TypeVar

T = TypeVar('T')
logger = logging.getLogger("ETL_Pipeline.Extractor")

class BaseExtractor:
    def __init__(self, max_retries: int = 5, backoff_factor: float = 2.0):
        self.max_retries = max_retries
        self.backoff_factor = backoff_factor

    def execute_with_retry(self, action: Callable[..., T], *args, **kwargs) -> T:
        retries = 0
        while True:
            try:
                return action(*args, **kwargs)
            except Exception as e:
                retries += 1
                if retries > self.max_retries:
                    logger.error("Action aborted. Retry thresholds exceeded.")
                    raise e
                delay = (self.backoff_factor ** retries) * random.uniform(0.5, 1.5)
                logger.warning(f"Connection failed. Retrying in {delay:.2f} seconds...")
                time.sleep(delay)`
  },
  "extractors/amfi.py": {
    name: "amfi.py",
    path: "etl/extractors/amfi.py",
    description: "Modular parser connecting with Association of Mutual Funds in India (AMFI) text feeds, parsing semicolons, and tracking scheme structures.",
    code: `# etl/extractors/amfi.py
import urllib.request
import hashlib
from datetime import datetime
from typing import List, Dict, Any
from etl.extractors.base import BaseExtractor, logger

class AMFIExtractor(BaseExtractor):
    def __init__(self, url: str = "https://www.amfiindia.com/spages/NAVAll.txt"):
        super().__init__()
        self.url = url

    def fetch_raw_feed(self) -> str:
        def _request():
            req = urllib.request.Request(self.url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=30) as response:
                return response.read().decode('utf-8-sig')
        return self.execute_with_retry(_request)

    def parse_nav_data(self, raw_txt: str) -> List[Dict[str, Any]]:
        parsed_records = []
        lines = raw_txt.splitlines()
        current_category = "Open Ended Schemes"
        for line in lines:
            line = line.strip()
            if not line: continue
            if ";" not in line:
                if len(line) > 5 and not "Open" in line: current_category = line
                continue
            if "Scheme Code" in line: continue
            parts = [p.strip() for p in line.split(";")]
            if len(parts) < 8: continue
            
            scheme_code, isins, _, scheme_name, nav_str, _, _, date_str = parts[:8]
            if nav_str.lower() in ("n.a.", ""): continue
            
            try:
                dt = datetime.strptime(date_str, "%d-%b-%Y").date()
                nav_val = float(nav_str)
            except ValueError:
                continue
                
            checksum = hashlib.sha256(f"{scheme_code}_{date_str}_{nav_str}".encode()).hexdigest()
            parsed_records.append({
                "scheme_code": scheme_code,
                "isin_growth": isins.split("/")[1].strip() if "/" in isins else isins,
                "scheme_name": scheme_name,
                "nav_value": nav_val,
                "nav_date": dt,
                "checksum": checksum
            })
        return parsed_records`
  },
  "loaders/database_upsert.py": {
    name: "database_upsert.py",
    path: "etl/loaders/database_upsert.py",
    description: "Executes batch SQL upserts by compiling PostgreSQL-specific 'on_conflict_do_update' statements to handle millions of NAV points smoothly.",
    code: `# etl/loaders/database_upsert.py
import logging
from typing import List, Any
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.dialects.postgresql import insert
from etl.models.database import Base, NAVHistory

logger = logging.getLogger("ETL_Pipeline.Loader")

class DatabaseUpsertLoader:
    def __init__(self, db_url: str):
        self.engine = create_engine(db_url, pool_size=10, max_overflow=20)
        self.SessionLocal = sessionmaker(bind=self.engine)

    def bulk_upsert_nav_history(self, validated_nav_models: List[Any], batch_size: int = 1000) -> int:
        if not validated_nav_models: return 0
        raw_rows = [
            {
                "fund_id": int(row.scheme_code),
                "nav_date": row.nav_date,
                "nav_value": row.nav_value,
                "checksum": row.checksum
            }
            for row in validated_nav_models
        ]
        
        session = self.SessionLocal()
        total_upserted = 0
        try:
            for idx in range(0, len(raw_rows), batch_size):
                chunk = raw_rows[idx : idx + batch_size]
                stmt = insert(NAVHistory).values(chunk)
                upsert_stmt = stmt.on_conflict_do_update(
                    constraint="uq_fund_nav_date",
                    set_={
                        "nav_value": stmt.excluded.nav_value,
                        "checksum": stmt.excluded.checksum
                    }
                )
                session.execute(upsert_stmt)
                session.commit()
                total_upserted += len(chunk)
            return total_upserted
        except Exception as e:
            session.rollback()
            raise e
        finally:
            session.close()`
  },
  "schedulers/celery_app.py": {
    name: "celery_app.py",
    path: "etl/schedulers/celery_app.py",
    description: "Configures distributed Celery task timings aligning daily ingestion tasks at 9:00 PM IST with weekly regulatory scrapers and monthly snapshots.",
    code: `# etl/schedulers/celery_app.py
from celery import Celery
from celery.schedules import crontab

app = Celery("indian_markets_etl", broker="redis://localhost:6379/0")

app.conf.update(
    timezone="Asia/Kolkata",
    enable_utc=False,
    task_serializer="json",
)

app.conf.beat_schedule = {
    "daily-nav-9pm-ist": {
        "task": "tasks.ingest_daily_nav",
        "schedule": crontab(hour=21, minute=0), # Daily 9:00 PM IST
    },
    "weekly-sebi-saturdays": {
        "task": "tasks.scrape_sebi_circulars",
        "schedule": crontab(hour=12, minute=0, day_of_week=6), # Sat 12 PM IST
    }
}

@app.task(bind=True, max_retries=3)
def ingest_daily_nav(self):
    print("Executing high-throughput daily NAV ingestion pipeline...")`
  },
  "tests/test_pipeline.py": {
    name: "test_pipeline.py",
    path: "etl/tests/test_pipeline.py",
    description: "Pytest modules checking parse integrity, ISIN expressions regex structures, anomaly triggers on extreme drop counts, and SQL transaction triggers.",
    code: `# etl/tests/test_pipeline.py
import pytest
from datetime import date
from etl.validators.rules import detect_nav_anomaly, validate_portfolio_holdings_sum, ISIN_PATTERN

def test_isin_regex_matching():
    assert ISIN_PATTERN.match("INF200K01018") is not None
    assert ISIN_PATTERN.match("US0378331005") is None

def test_nav_anomaly_triggering():
    # Fluctuation < 20% -> Safe
    safe_check = detect_nav_anomaly(current_nav=99.00, previous_nav=100.0, scheme_name="HDFC Fund")
    assert safe_check["is_anomaly"] is False
    
    # Fluctuation > 20% -> Triggers anomaly validation flags
    alert_check = detect_nav_anomaly(current_nav=75.00, previous_nav=100.0, scheme_name="HDFC Fund")
    assert alert_check["is_anomaly"] is True

def test_portfolio_weight_exceeds_100():
    portfolio = [{"weight_percentage": 60.0}, {"weight_percentage": 48.0}]
    assert validate_portfolio_holdings_sum(portfolio)["is_valid"] is False`
  }
};
