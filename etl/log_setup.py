# etl/log_setup.py
import logging
import sys
import json
from datetime import datetime

class StructuredJSONFormatter(logging.Formatter):
    """
    Standard logs to structured JSON outputs. Perfect for ingestion into
    Datadog, AWS Cloudwatch, or Google Cloud Logging portfolios.
    """
    
    def format(self, record: logging.LogRecord) -> str:
        log_payload = {
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "line": record.lineno
        }
        if record.exc_info:
            log_payload["exception"] = self.formatException(record.exc_info)
            
        return json.dumps(log_payload)


def configure_pipeline_logging(json_format: bool = False):
    """
    Initializes global logging standardizations.
    """
    root_log = logging.getLogger()
    root_log.setLevel(logging.INFO)
    
    # Clean old handlers
    for handler in root_log.handlers[:]:
        root_log.removeHandler(handler)
        
    sh = logging.StreamHandler(sys.stdout)
    if json_format:
        sh.setFormatter(StructuredJSONFormatter())
    else:
        # Standard human readable console layout
        standard_format = logging.Formatter(
            '[%(asctime)s] [%(levelname)s] [%(name)s:%(lineno)d] - %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        )
        sh.setFormatter(standard_format)
        
    root_log.addHandler(sh)
    
    # Create specific module loggers
    logging.getLogger("ETL_Pipeline").setLevel(logging.INFO)

# Run standard initialization on import
configure_pipeline_logging()
