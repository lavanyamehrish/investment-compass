# etl/extractors/ipo_nfo.py
from datetime import datetime, date, timedelta
from typing import List, Dict, Any
from etl.extractors.base import BaseExtractor, logger

class IPONFOExtractor(BaseExtractor):
    """
    Scans and indexes upcoming and active New Fund Offers (NFOs) and Initial Public Offers (IPOs).
    Enriches tracking details with pricing boards, allocation sizes, and GMP valuations.
    """
    
    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def fetch_active_ipos(self) -> List[Dict[str, Any]]:
        """
        Retrieves active IPO indices and grey market premium estimators.
        """
        now = date.today()
        # Simulated parsed JSON feeds
        mock_ipos = [
            {
                "company_name": "Acme Fintech Solutions India Ltd",
                "symbol": "ACMEFIN",
                "issue_size_cores": 1850.00,
                "price_band_min": 720.00,
                "price_band_max": 765.00,
                "open_date": (now - timedelta(days=2)),
                "close_date": (now + timedelta(days=1)),
                "listing_date": (now + timedelta(days=8)),
                "subscription_times": 3.45,
                "retail_oversubscription": 5.20,
                "qib_oversubscription": 1.10,
                "gmp_approx": 145.00, # Grey Market Premium in INR
                "status": "Open"
            },
            {
                "company_name": "Bharat Renewable Energy Ltd",
                "symbol": "BRECL",
                "issue_size_cores": 4200.00,
                "price_band_min": 240.00,
                "price_band_max": 255.00,
                "open_date": (now + timedelta(days=10)),
                "close_date": (now + timedelta(days=13)),
                "listing_date": (now + timedelta(days=21)),
                "subscription_times": 0.00,
                "retail_oversubscription": 0.00,
                "qib_oversubscription": 0.00,
                "gmp_approx": 85.00,
                "status": "Upcoming"
            },
            {
                "company_name": "Tata Consumer Products Logistics Ltd",
                "symbol": "TCPL",
                "issue_size_cores": 3100.00,
                "price_band_min": 510.00,
                "price_band_max": 540.00,
                "open_date": (now - timedelta(days=12)),
                "close_date": (now - timedelta(days=9)),
                "listing_date": (now - timedelta(days=2)),
                "subscription_times": 68.40,
                "retail_oversubscription": 34.20,
                "qib_oversubscription": 112.50,
                "gmp_approx": 230.00,
                "status": "Listed"
            }
        ]
        logger.info(f"IPO Extractor: Indexed {len(mock_ipos)} active and upcoming Indian IPO issues.")
        return mock_ipos

    def fetch_active_nfos(self) -> List[Dict[str, Any]]:
        """
        Retrieves active NFO schedules from AMC aggregators.
        """
        now = date.today()
        mock_nfos = [
            {
                "amc_name": "SBI Mutual Fund",
                "scheme_name": "SBI Manufacturing Momentum Fund - NFO",
                "category": "Equity - Sectoral",
                "open_date": (now - timedelta(days=3)),
                "close_date": (now + timedelta(days=11)),
                "allotment_date": (now + timedelta(days=18)),
                "min_subscription_amount": 5000.00,
                "fund_manager": "Mr. Richard D'souza",
                "benchmark_name": "Nifty India Manufacturing TRI"
            },
            {
                "amc_name": "HDFC Mutual Fund",
                "scheme_name": "HDFC Silver ETF Fund of Fund",
                "category": "Other Category - FoF - Domestic",
                "open_date": (now + timedelta(days=2)),
                "close_date": (now + timedelta(days=16)),
                "allotment_date": (now + timedelta(days=23)),
                "min_subscription_amount": 100.00,
                "fund_manager": "Mr. Arun Agarwal",
                "benchmark_name": "Domestic Price of Silver"
            }
        ]
        logger.info(f"NFO Extractor: Loaded {len(mock_nfos)} actively scheduled New Fund Offers.")
        return mock_nfos

    def extract(self) -> Dict[str, List[Dict[str, Any]]]:
        """
        Executes pipeline: Fetches both IPOs and NFOs.
        """
        logger.info("Initializing IPO/NFO Scan Orchestration Layer...")
        try:
            return {
                "ipos": self.fetch_active_ipos(),
                "nfos": self.fetch_active_nfos()
            }
        except Exception as e:
            logger.error(f"Failed to scan IPO/NFO items: {str(e)}")
            raise e
