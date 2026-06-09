# etl/extractors/amfi.py
import urllib.request
import hashlib
from datetime import datetime, date
from typing import List, Dict, Any, Optional
from etl.extractors.base import BaseExtractor, logger

class AMFIExtractor(BaseExtractor):
    """
    AMFI India Parser - Extracting daily Net Asset Values (NAV).
    Processes raw text documents with semicolons separation from AMFI's official web servers.
    """
    
    def __init__(self, url: str = "https://www.amfiindia.com/spages/NAVAll.txt", **kwargs):
        super().__init__(**kwargs)
        self.url = url

    def fetch_raw_feed(self) -> str:
        """
        Connects to AMFI and returns raw feed text with retry checks.
        """
        def _request():
            # Add user-agent headers to simulate standard browser requests
            req = urllib.request.Request(
                self.url,
                headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/100.0.0.0'}
            )
            with urllib.request.urlopen(req, timeout=30) as response:
                return response.read().decode('utf-8-sig', errors='ignore')
        
        return self.execute_with_retry(_request)

    def parse_nav_data(self, raw_txt: str) -> List[Dict[str, Any]]:
        """
        Parses AMFI text content line by line using semiclon parsing rules.
        Format layout expected:
        Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Repurchase Price;Sale Price;Date
        """
        parsed_records = []
        lines = raw_txt.splitlines()
        
        current_category = "Open Ended Schemes" # Stateful header parsing default
        
        for line in lines:
            line = line.strip()
            # Skip empty lines
            if not line:
                continue
                
            # Recognize category dividers
            if ";" not in line:
                if len(line) > 5 and not line.startswith("Open Ended Schemes") and not line.startswith("STARS"):
                    current_category = line
                continue
                
            # Skip CSV structural header lines
            if "Scheme Code" in line or "ISIN Growth" in line:
                continue
                
            parts = [p.strip() for p in line.split(";")]

            # New AMFI format
            if len(parts) == 6:
                scheme_code, isins, isin_reinvest, scheme_name, nav_str, date_str = parts

                repurchase_str = None
                sale_str = None

            # Legacy AMFI format
            elif len(parts) >= 8:
                scheme_code, isins, isin_reinvest, scheme_name, nav_str, repurchase_str, sale_str, date_str = parts[:8]

            else:
                continue
            
            # Skip records without a scheme code or valid NAV
            if not scheme_code or nav_str.lower() in ("n.a.", "na", ""):
                continue
                
            # Split joint ISIN representation
            # Expected e.g. INF200K01018 / INF200K01026
            isin_parts = [i.strip() for i in isins.split("/")]
            isin_payout = isin_parts[0] if len(isin_parts) > 0 else None
            isin_growth = isin_parts[1] if len(isin_parts) > 1 else isin_payout
            
            try:
                # Convert date format "DD-MMM-YYYY" in AMFI feeds (e.g. "08-Jun-2026")
                dt = datetime.strptime(date_str, "%d-%b-%Y").date()
            except ValueError:
                # Fallback to standard ISO formats if any, otherwise skip
                try:
                    dt = datetime.strptime(date_str, "%Y-%m-%d").date()
                except ValueError:
                    continue
                    
            try:
                nav = float(nav_str)
                repurchase = float(repurchase_str) if repurchase_str and repurchase_str.lower() not in ("n.a.", "na") else None
                sale = float(sale_str) if sale_str and sale_str.lower() not in ("n.a.", "na") else None
            except ValueError:
                continue

            # Generate SHA256 checksum based on stable keys to form unique constraints and handle idempotency
            line_payload = f"{scheme_code}_{dt.isoformat()}_{nav_str}"
            sha_checksum = hashlib.sha256(line_payload.encode('utf-8')).hexdigest()

            record = {
                "scheme_code": scheme_code,
                "isin_payout": isin_payout,
                "isin_growth": isin_growth,
                "isin_reinvest": isin_reinvest,
                "scheme_name": scheme_name,
                "nav_value": nav,
                "repurchase_price": repurchase,
                "sale_price": sale,
                "nav_date": dt,
                "category": current_category,
                "sub_category": None, # Dynamic extraction downstream
                "scheme_type": "Open-Ended" if "open" in current_category.lower() else "Close-Ended",
                "checksum": sha_checksum,
                "ingestion_source": "AMFI_FEED",
                "lineage_timestamp": datetime.utcnow()
            }
            parsed_records.append(record)
            
        logger.info(f"AMFI Extract Success: Extracted {len(parsed_records)} active NAV records.")
        return parsed_records

    def extract(self) -> List[Dict[str, Any]]:
        """
        Executes pipeline: Fetches and parses.
        """
        logger.info("Initializing AMFI Daily NAV Extraction Flow...")
        try:
            raw_content = self.fetch_raw_feed()
            return self.parse_nav_data(raw_content)
        except Exception as e:
            logger.error(f"Failed to ingest from AMFI servers: {str(e)}")
            raise e
