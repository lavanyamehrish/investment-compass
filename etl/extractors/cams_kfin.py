# etl/extractors/cams_kfin.py
import hashlib
from datetime import datetime, date
from typing import List, Dict, Any
from etl.extractors.base import BaseExtractor, logger

class CAMSPortfolioExtractor(BaseExtractor):
    """
    Simulates portfolio snapshot processing derived from CAMS and KFintech registrar feeds.
    Ingests monthly fund holding structures (securities, ISINs, weight percentages, sectors).
    """
    
    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def fetch_monthly_holdings(self, reporting_date: date) -> List[Dict[str, Any]]:
        """
        Parses monthly stock allocation list per mutual fund.
        Below is a fully structured engine simulating production API or file processing.
        """
        # Formulate portfolio stocks allocation structure for a mock popular Large Cap Fund
        # Represents dynamic holding configurations
        mock_companies = [
            ("INF179K01235", "HDFC Bank Ltd", "HDFCBANK", 9.45, "Financial Services", 1450000, 245600000.00),
            ("INF204K01248", "Reliance Industries Ltd", "RELIANCE", 8.80, "Oil, Gas & Fuels", 920000, 228700000.00),
            ("INF090I01239", "Infosys Ltd", "INFY", 6.12, "Information Technology", 430000, 159200000.00),
            ("INF112M01221", "ICICI Bank Ltd", "ICICIBANK", 5.95, "Financial Services", 610000, 154700000.00),
            ("INF228K01115", "Tata Consultancy Services Ltd", "TCS", 4.30, "Information Technology", 150000, 111800000.00),
            ("INF403L01018", "Larsen & Toubro Ltd", "LT", 3.85, "Construction & Infra", 180000, 100100000.00),
            ("INE062A01020", "State Bank of India", "SBIN", 3.20, "Financial Services", 490000, 83200000.00),
            ("INE154A01025", "ITC Ltd", "ITC", 2.90, "Consumer Fast Moving Goods", 1100000, 75400000.00),
            ("INE001A01036", "Axis Bank Ltd", "AXISBANK", 2.65, "Financial Services", 280000, 68900000.00),
            ("INE021A01026", "Asian Paints Ltd", "ASIANPAINT", 1.80, "Consumer Discretionary", 120000, 46800000.00)
        ]
        
        parsed_holdings = []
        for isin, name, ticker, weight, sector, qty, val in mock_companies:
            # Checksum generation per holding line
            line_payload = f"119598_{reporting_date.isoformat()}_{ticker}_{weight}"
            checksum_sha = hashlib.sha256(line_payload.encode('utf-8')).hexdigest()
            
            holding_record = {
                "scheme_code": "119598", # e.g. "Parag Parikh Flexi Cap Fund" representation
                "holding_date": reporting_date,
                "company_name": name,
                "security_isin": isin,
                "exchange_ticker": ticker,
                "weight_percentage": weight,
                "sectors_classification": sector,
                "quantity_held": qty,
                "market_value_inr": val,
                "checksum": checksum_sha,
                "ingestion_source": "CAMS_REGISTRAR",
                "lineage_timestamp": datetime.utcnow()
            }
            parsed_holdings.append(holding_record)
            
        logger.info(f"CAMS Parser: Extracted {len(parsed_holdings)} securities allocations for {reporting_date.strftime('%B %Y')}.")
        return parsed_holdings

    def extract(self, reporting_date: date) -> List[Dict[str, Any]]:
        """
        Executes pipeline: Fetches and parses.
        """
        logger.info(f"Initiating Portfolio Holdings Synchronizer for target date: {reporting_date}...")
        try:
            return self.fetch_monthly_holdings(reporting_date)
        except Exception as e:
            logger.error(f"Failed to ingest CAMS/KFintech records: {str(e)}")
            raise e
