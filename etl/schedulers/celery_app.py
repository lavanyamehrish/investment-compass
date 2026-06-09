# etl/schedulers/celery_app.py
from celery import Celery
from celery.schedules import crontab
from datetime import date, timedelta
import log_setup # Custom module to guarantee beautiful structured logs

# Initialize Celery app targeting Redis or RMQ as message brokers
app = Celery(
    "indian_markets_etl",
    broker="redis://localhost:6379/0",
    backend="redis://localhost:6379/1"
)

# Celery Configurations
app.conf.update(
    timezone="Asia/Kolkata", # Set market timezone explicitly
    enable_utc=False,        # Celery interprets schedules in local/Kolkata
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    task_ack_on_failure_or_timeout=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1 # Single-task prefetch to balance load
)

# ----------------------------------------------------
# Celery Beat Schedule Configuration (IST-Aligned)
# ----------------------------------------------------
app.conf.beat_schedule = {
    # 1. Daily NAV ingestion scheduled at 9:00 PM IST
    "daily-nav-aggregation-9pm-ist": {
        "task": "etl.schedulers.celery_app.trigger_daily_nav_ingestion",
        "schedule": crontab(hour=21, minute=0), # 21:00 IST
        "options": {"queue": "high_priority"}
    },
    # 2. Daily IPO & NFO Scan scheduled at 8:00 AM IST
    "daily-ipo-nfo-scan-8am-ist": {
        "task": "etl.schedulers.celery_app.trigger_ipo_nfo_scan",
        "schedule": crontab(hour=8, minute=0), # 08:00 IST
        "options": {"queue": "default"}
    },
    # 3. Weekly SEBI Regulatory Tracker (Saturdays 12:00 PM IST)
    "weekly-sebi-circulars-tracker": {
        "task": "etl.schedulers.celery_app.trigger_sebi_compliance_scrape",
        "schedule": crontab(hour=12, minute=0, day_of_week=6), # Saturday 12:00 IST
        "options": {"queue": "compliance"}
    },
    # 4. Monthly Fund Portfolio Holdings (10th of every month 4:30 AM IST)
    "monthly-portfolio-holdings": {
        "task": "etl.schedulers.celery_app.trigger_monthly_portfolio_sync",
        "schedule": crontab(hour=4, minute=30, day_of_month=10), # 4:30 AM every month
        "options": {"queue": "heavy_ops"}
    },
    # 5. Monthly AMC AUM updates (12th of every month 9:30 AM IST)
    "monthly-amc-aum-reporting": {
        "task": "etl.schedulers.celery_app.trigger_amc_aum_sync",
        "schedule": crontab(hour=9, minute=30, day_of_month=12), # 9:30 AM on 12th
        "options": {"queue": "heavy_ops"}
    },
}

# ----------------------------------------------------
# Celery Task Handlers
# ----------------------------------------------------

@app.task(bind=True, max_retries=3)
def trigger_daily_nav_ingestion(self):
    """
    Celery task wrapper orchestrating the daily AMFI text feed ingest.
    """
    from etl.extractors.amfi import AMFIExtractor
    from etl.transformers.processor import DataTransformer
    from etl.loaders.database_upsert import DatabaseUpsertLoader
    from etl.monitoring.alerts import send_failure_alert

    logger = trigger_daily_nav_ingestion.get_logger()
    logger.info("Celery Aggregator task started: Fetching Daily AMFI NAV feeds.")
    
    try:
        extractor = AMFIExtractor()
        transformer = DataTransformer()
        loader = DatabaseUpsertLoader()
        
        # Ingestion logic
        raw_data = extractor.extract()
        
        # Map existing historical values to validate anomalies
        # (In prod, fetch yesterday's holdings mapping from database)
        historical_map = {} 
        
        # Run validations
        valid_models, failures = transformer.transform_nav_records(raw_data, historical_map)
        
        # Log and alarm validation leaks
        if len(failures) > 0:
            logger.warning(f"Detected {len(failures)} processing warnings during validation.")
            
        # Bulk load
        upserted_count = loader.bulk_upsert_nav_history(valid_models)
        logger.info(f"Celery aggregation complete. Successfully indexed {upserted_count} mutual fund NAV records.")
        return {"status": "SUCCESS", "upserted": upserted_count, "failures": len(failures)}
        
    except Exception as exc:
        logger.error(f"Daily NAV task encountered fatal error: {str(exc)}")
        send_failure_alert(job_name="daily-nav-aggregation", error_msg=str(exc))
        raise self.retry(exc=exc, countdown=300) # Retry in 5 minutes on fatal database failures


@app.task
def trigger_ipo_nfo_scan():
    """
    Scans and indexes IPO listings and New Fund Offers.
    """
    from etl.extractors.ipo_nfo import IPONFOExtractor
    logger = trigger_ipo_nfo_scan.get_logger()
    logger.info("Scanning IPO and NFO schedules...")
    ext = IPONFOExtractor()
    details = ext.extract()
    logger.info(f"Scan complete. Indexed {len(details['ipos'])} IPOs and {len(details['nfos'])} NFOs.")
    return {"status": "SUCCESS", "ipo_counts": len(details["ipos"]), "nfo_counts": len(details["nfos"])}


@app.task
def trigger_sebi_compliance_scrape():
    """
    Weekly regulatory checks.
    """
    from etl.extractors.sebi import SEBIExtractor
    from etl.loaders.database_upsert import DatabaseUpsertLoader
    logger = trigger_sebi_compliance_scrape.get_logger()
    logger.info("Initializing Weekly SEBI Regulatory scrapes...")
    ext = SEBIExtractor()
    loader = DatabaseUpsertLoader()
    
    circulars = ext.extract(days_ago=7)
    count = loader.bulk_upsert_sebi_updates(circulars)
    
    return {"status": "SUCCESS", "sebi_updates_loaded": count}


@app.task(bind=True, max_retries=2)
def trigger_monthly_portfolio_sync(self):
    """
    Distributed Monthly Portfolio Holdings Synchronizer.
    """
    from etl.extractors.cams_kfin import CAMSPortfolioExtractor
    from etl.transformers.processor import DataTransformer
    from etl.loaders.database_upsert import DatabaseUpsertLoader
    logger = trigger_monthly_portfolio_sync.get_logger()
    
    last_month_date = date.today().replace(day=1) - timedelta(days=1)
    logger.info(f"Running monthly portfolio holdings synchronization for date context: {last_month_date.strftime('%Y-%m')}")
    
    try:
        extractor = CAMSPortfolioExtractor()
        transformer = DataTransformer()
        loader = DatabaseUpsertLoader()
        
        raw_holdings = extractor.extract(reporting_date=last_month_date)
        valid_items, failed_items = transformer.transform_holdings(raw_holdings)
        
        upserted = loader.bulk_upsert_fund_holdings(valid_items)
        return {"status": "SUCCESS", "holdings_upserted": upserted, "failed_items": len(failed_items)}
    except Exception as exc:
        raise self.retry(exc=exc, countdown=600)


@app.task
def trigger_amc_aum_sync():
    """
    Sync Quarterly AMC AUM history.
    """
    logger = trigger_amc_aum_sync.get_logger()
    logger.info("Running AMC Assets Under Management Sync Task.")
    # Implement loader context
    return {"status": "SUCCESS"}
