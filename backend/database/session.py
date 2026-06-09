# backend/database/session.py
import os
import logging
from typing import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.exc import DBAPIError

logger = logging.getLogger("InvestmentCompass.Database")

# Fetch configuration variables with safe fallback defaults
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "postgres_secret")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "investment_compass")

# Construct standard connection URL for SQLAlchemy engine
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///investment_compass.db"
)

# Initialize engine with enterprise-grade pool parameters suitable for high-throughput
# connections, automatic idle pings, and connection timeouts.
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
        db.close()
