# etl/extractors/base.py
import time
import random
import logging
from typing import Callable, Any, TypeVar

T = TypeVar('T')

logger = logging.getLogger("ETL_Pipeline.Extractor")

class BaseExtractor:
    """
    Substracts standard ingestion footprints (e.g. exponential backoff, retry mechanisms, failure logs).
    """
    
    def __init__(self, max_retries: int = 5, backoff_factor: float = 2.0):
        self.max_retries = max_retries
        self.backoff_factor = backoff_factor

    def execute_with_retry(self, action: Callable[..., T], *args, **kwargs) -> T:
        """
        Executes a network or extraction activity with exponential backoff and jitter.
        """
        retries = 0
        current_delay = 1.0 # start delay in seconds
        
        while True:
            try:
                return action(*args, **kwargs)
            except Exception as e:
                retries += 1
                if retries > self.max_retries:
                    logger.error(f"Action failed after {self.max_retries} attempts. Raising exception.")
                    raise e
                
                # Exponential backoff: base * (factor ^ retry)
                # Jitter helps break concurrent API blockages
                jitter = random.uniform(0.5, 1.5)
                current_delay = float(self.backoff_factor ** retries) * jitter
                
                logger.warning(
                    f"Extraction checkpoint failed (Attempt {retries}/{self.max_retries}): {str(e)}. "
                    f"Backing off for {current_delay:.2f} seconds before retrying..."
                )
                time.sleep(current_delay)
