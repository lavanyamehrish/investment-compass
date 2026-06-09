# etl/config/setting.py
import os
from typing import Optional
from dotenv import load_dotenv

# Load local environment variables if any
load_dotenv()

class Settings:
    # Service settings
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
        # Construct production-ready SQLAlchemy Connection String
        return f"postgresql+psycopg2://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
    
    # Ingestion Feed URLs (AMFI daily NAV feed)
    AMFI_NAV_URL: str = os.getenv("AMFI_NAV_URL", "https://www.amfiindia.com/spages/NAVAll.txt")
    SEBI_CIRCULAR_URL: str = os.getenv("SEBI_CIRCULAR_URL", "https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListingAll=yes")
    
    # Batch Processing Config
    NAV_BATCH_SIZE: int = int(os.getenv("NAV_BATCH_SIZE", "1000"))
    API_MAX_RETRIES: int = int(os.getenv("API_MAX_RETRIES", "5"))
    API_BACKOFF_FACTOR: float = float(os.getenv("API_BACKOFF_FACTOR", "2.0"))
    
    # Alerting Credentials (Webhooks / Slack)
    SLACK_ALERT_WEBHOOK: Optional[str] = os.getenv("SLACK_ALERT_WEBHOOK", None)
    PAGERDUTY_ROUTING_KEY: Optional[str] = os.getenv("PAGERDUTY_ROUTING_KEY", None)

settings = Settings()
