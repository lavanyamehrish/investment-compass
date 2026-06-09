# etl/tests/test_pipeline.py
import pytest
from datetime import date
from unittest.mock import MagicMock, patch

from etl.extractors.amfi import AMFIExtractor
from etl.validators.rules import detect_nav_anomaly, validate_portfolio_holdings_sum, ISIN_PATTERN
from etl.transformers.processor import DataTransformer
from etl.loaders.database_upsert import DatabaseUpsertLoader

# ----------------------------------------------------
# 1. Extractor Unit Tests
# ----------------------------------------------------

def test_amfi_extractor_line_parsing():
    """
    Asserts raw AMFI text inputs parse correctly into structured dict entries.
    """
    raw_sample = (
        "Open Ended Schemes ( Equity Scheme - Large Cap Fund )\n"
        "Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Repurchase Price;Sale Price;Date\n"
        "119598;INF200K01223 / INF200K01018;INF200K01249;Parag Parikh Flexi Cap Fund - Direct;112.4532;112.4532;112.4532;08-Jun-2026\n"
    )
    
    extractor = AMFIExtractor()
    results = extractor.parse_nav_data(raw_sample)
    
    assert len(results) == 1
    record = results[0]
    assert record["scheme_code"] == "119598"
    assert record["isin_payout"] == "INF200K01223"
    assert record["isin_growth"] == "INF200K01018"
    assert record["isin_reinvest"] == "INF200K01249"
    assert record["scheme_name"] == "Parag Parikh Flexi Cap Fund - Direct"
    assert record["nav_value"] == 112.4532
    assert record["nav_date"] == date(2026, 6, 8)
    assert record["scheme_type"] == "Open-Ended"


# ----------------------------------------------------
# 2. Validator & Anomaly Unit Tests
# ----------------------------------------------------

def test_isin_regex_matching():
    """
    Meticulously screens Indian ISIN configurations.
    """
    valid_isin = "INF200K01018"
    invalid_isin = "US0378331005" # USA ISIN is rejected by local Indian profile rule

    assert ISIN_PATTERN.match(valid_isin) is not None
    assert ISIN_PATTERN.match(invalid_isin) is None


def test_nav_anomaly_triggering():
    """
    Checks that the anomaly detector flags daily NAV drops > 20%
    """
    prev_nav = 100.00
    
    # 1. Test standard fluctuation (1% drop) -> Safe
    safe_check = detect_nav_anomaly(current_nav=99.00, previous_nav=prev_nav, scheme_name="HDFC Large Cap")
    assert safe_check["is_anomaly"] is False
    assert safe_check["delta_pct"] == -1.0
    
    # 2. Test anomalous collapse (25% drop) -> Triggers Flag
    alert_check = detect_nav_anomaly(current_nav=75.00, previous_nav=prev_nav, scheme_name="HDFC Large Cap")
    assert alert_check["is_anomaly"] is True
    assert alert_check["delta_pct"] == -25.0
    assert "Extreme daily volatility detected" in alert_check["reason"]


def test_holdings_percentage_sum_exceeds_100():
    """
    Asserts allocations exceeding the standard 100% threshold trigger a structural error.
    """
    valid_portfolio = [
        {"weight_percentage": 50.0},
        {"weight_percentage": 49.95}
    ]
    invalid_portfolio = [
        {"weight_percentage": 60.0},
        {"weight_percentage": 45.0} # Totals 105% (exceeds threshold limits)
    ]
    
    assert validate_portfolio_holdings_sum(valid_portfolio, ep_margin=0.05)["is_valid"] is True
    assert validate_portfolio_holdings_sum(invalid_portfolio, ep_margin=0.05)["is_valid"] is False


# ----------------------------------------------------
# 3. Transformer Unit Tests
# ----------------------------------------------------

def test_data_transformer_nav_mapping():
    """
    Validates general transform mapping of parsed items into models.
    """
    raw_sample = [{
        "scheme_code": "119598",
        "scheme_name": "Parag Parikh Flexi Cap Fund",
        "isin_growth": "INF200K01018",
        "nav_value": 115.42,
        "nav_date": date(2026, 6, 8),
        "checksum": "a" * 64,  # valid sha256 mock
        "repurchase_price": 115.42,
        "sale_price": None
    }]
    
    transformer = DataTransformer()
    valid, failed = transformer.transform_nav_records(raw_sample, historical_nav_map={})
    
    assert len(valid) == 1
    assert len(failed) == 0
    assert valid[0].nav_value == 115.42


# ----------------------------------------------------
# 4. Loader Database & End-to-End Mocks
# ----------------------------------------------------

@patch("etl.loaders.database_upsert.create_engine")
def test_database_bulk_upsert_logic(mock_create_engine):
    """
    Asserts database transactions perform bulk upsert rules on Postgres engine.
    """
    loader = DatabaseUpsertLoader("sqlite:///:memory:") 
    loader.get_session = MagicMock()
    mock_session = loader.get_session.return_value
    
    validated_item_mock = MagicMock()
    validated_item_mock.scheme_code = "119598"
    validated_item_mock.nav_date = date(2026, 6, 8)
    validated_item_mock.nav_value = 112.50
    validated_item_mock.repurchase_price = 112.50
    validated_item_mock.sale_price = None
    validated_item_mock.checksum = "s" * 64

    loader.bulk_upsert_nav_history([validated_item_mock])
    
    # Assert session execution and transactional lifecycle rules occurred
    assert mock_session.execute.called
    assert mock_session.commit.called
    assert mock_session.close.called
