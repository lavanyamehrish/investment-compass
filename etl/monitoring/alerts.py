# etl/monitoring/alerts.py
import urllib.request
import json
import logging
from typing import Optional
from etl.config.setting import settings

logger = logging.getLogger("ETL_Pipeline.Monitor")

def send_failure_alert(job_name: str, error_msg: str, metric_context: Optional[dict] = None) -> bool:
    """
    Orchestrates webhook pushes and telemetry integration when pipeline failures occur.
    Triggers Slack endpoints or PagerDuty incident hooks configured as secrets.
    """
    logger.error(f"[SYSTEM_CRITICAL] Job '{job_name}' failed! Message: {error_msg}")
    
    # Send to standard logger stream
    payload = {
        "text": f"🚨 *ETL Pipeline Critical Alert*: `{job_name}` failed in Production!\n"
                f"*Error message*: `{error_msg}`\n"
                f"*Timestamp*: `{logging.Formatter.default_time_format}`\n"
                f"*Context*: `{json.dumps(metric_context or {})}`"
    }

    # 1. Slack Ingestion Trigger
    if settings.SLACK_ALERT_WEBHOOK:
        try:
            req = urllib.request.Request(
                settings.SLACK_ALERT_WEBHOOK,
                data=json.dumps(payload).encode('utf-8'),
                headers={"Content-Type": "application/json"}
            )
            with urllib.request.urlopen(req, timeout=10) as response:
                if response.status == 200:
                    logger.info("Successfully pushed Slack failure alert notification.")
                    return True
        except Exception as e:
            logger.warning(f"Failed to dispatch alert context to Slack workspace: {str(e)}")

    # 2. PagerDuty Ingestion Trigger
    if settings.PAGERDUTY_ROUTING_KEY:
        pd_payload = {
            "routing_key": settings.PAGERDUTY_ROUTING_KEY,
            "event_action": "trigger",
            "payload": {
                "summary": f"ETL Pipeline Job Failure: {job_name} - {error_msg[:100]}",
                "source": "Indian Markets Ingestion Worker",
                "severity": "critical",
                "custom_details": metric_context or {}
            }
        }
        try:
            req = urllib.request.Request(
                "https://events.pagerduty.com/v2/enqueue",
                data=json.dumps(pd_payload).encode('utf-8'),
                headers={"Content-Type": "application/json"}
            )
            with urllib.request.urlopen(req, timeout=10) as response:
                if response.status == 202:
                    logger.info("Successfully dispatched incident event to PagerDuty dashboard.")
                    return True
        except Exception as e:
            logger.warning(f"Could not connect with PagerDuty API: {str(e)}")

    return False


def validate_source_file_freshness(file_path: str, age_limit_hours: int = 24) -> bool:
    """
    Monitoring Hook: Audit if file creation/update timestamps fall within acceptable limits.
    Informs of delayed AMFI daily indices.
    """
    import os
    import time
    try:
        stat_info = os.stat(file_path)
        last_modified = stat_info.st_mtime
        time_elapsed = (time.time() - last_modified) / 3600.0
        
        if time_elapsed > age_limit_hours:
            logger.warning(f"[STALE_DATA_ALERT] File at {file_path} is {time_elapsed:.2f} hours old (threshold is {age_limit_hours}h).")
            return False
        return True
    except FileNotFoundError:
        logger.error(f"[MISSING_DATA_ALERT] Ingestion target file not found on disk: {file_path}")
        return False
