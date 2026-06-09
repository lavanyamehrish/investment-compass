# backend/main.py
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import os
from backend.models.models import Base
from backend.database.session import engine

from backend.database.session import verify_db_health, get_db
from backend.routes import amcs, funds, ipos_nfos_sebi, auth
from backend.middleware.logging import PerformanceLoggingMiddleware

# Configure basic log reporting
import logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s.%(funcName)s: %(message)s"
)
logger = logging.getLogger("InvestmentCompass.Main")

# Determine runtime environment configurations
ENV = os.getenv("ENV", "production")
DEBUG_MODE = ENV == "development"

app = FastAPI(
    title="Investment Compass Backend API Service",
    description=(
        "Production-grade financial analytics backend interconnecting ETL pipelines, "
        "historical AMFI NAV databases, and SEBI compliance alerts."
    ),
    version="1.6.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    debug=DEBUG_MODE
)

# CORS Policy definitions to support decoupling React instances
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict to verified deployment domains in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Active Performance Metrics & Timing tracing middleware
app.add_middleware(PerformanceLoggingMiddleware)

# Bind individual route groups
app.include_router(auth.router, prefix="/api")
app.include_router(amcs.router, prefix="/api")
app.include_router(funds.router, prefix="/api")
app.include_router(ipos_nfos_sebi.router, prefix="/api")

@app.on_event("startup")
def startup_event():
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables initialized.")

@app.get("/health", status_code=status.HTTP_200_OK, tags=["System Readiness Probe"])
def check_health():
    """
    Standard heartbeat probe tracking core system ready signals.
    """
    db_ok = verify_db_health()
    if not db_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Healthcheck failed: Database connection pool unresponsive."
        )
    return {
        "status": "healthy",
        "environment": ENV,
        "database_connected": True,
        "services": {
            "amfi_nav_sync": "active",
            "regulatory_scraper": "active",
            "cams_kfin_parser": "active"
        }
    }
