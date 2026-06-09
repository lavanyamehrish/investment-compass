# etl/validators/rules.py
import re
from datetime import date, datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, field_validator, model_validator


# Regular Expression for Indian ISIN Codes (ISO 6166, e.g. INF200K01018, INE002A01018)
# Must start with IN/INF, length of 12 characters, alphanumeric.
ISIN_PATTERN = re.compile(r"^(IN|INF)[A-Z0-9]{10}$")

class NAVValidationModel(BaseModel):
    """
    Pydantic model representing a single validated NAV record from AMFI feed.
    """
    scheme_code: str = Field(..., min_length=4, max_length=20, description="Unique AMFI Scheme Code")
    isin_growth: Optional[str] = None
    scheme_name: str = Field(..., min_length=2, max_length=255)
    nav_value: float = Field(..., gt=0.0, description="Net Asset Value must be strictly positive")
    nav_date: date
    repurchase_price: Optional[float] = Field(None, gt=0.0)
    sale_price: Optional[float] = Field(None, gt=0.0)
    checksum: str = Field(..., min_length=64, max_length=64, description="SHA256 data footprint")

    @field_validator("isin_growth")
    @classmethod
    def validate_isin(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        v_upper = value.upper().strip()
        if not ISIN_PATTERN.match(v_upper):
            raise ValueError(f"Invalid Indian ISIN code format: '{value}'. Expected 12 digits starting with IN/INF")
        return v_upper

    @field_validator("scheme_code")
    @classmethod
    def validate_scheme_code(cls, value: str) -> str:
        s_code = value.strip()
        if not s_code or s_code.lower() == "null" or s_code.lower() == "none":
            raise ValueError("Scheme code cannot be missing or string representation of null")
        return s_code


class PortfolioHoldingValidationModel(BaseModel):
    """
    Pydantic model validating client portfolio holdings from CAMS/KFintech records.
    """
    scheme_code: str
    holding_date: date
    company_name: str = Field(..., min_length=2, max_length=255)
    security_isin: Optional[str] = None
    weight_percentage: float = Field(..., ge=0.0, le=100.0)
    sectors_classification: Optional[str] = None
    quantity_held: Optional[float] = Field(None, ge=0.0)
    market_value_inr: Optional[float] = Field(None, ge=0.0)
    checksum: str
    
    @field_validator("security_isin")
    @classmethod
    def validate_holding_isin(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value.lower().strip() in ("", "null", "none"):
            return None
        v_upper = value.upper().strip()
        # General ISIN or Indian ISIN
        if not re.match(r"^[A-Z]{2}[A-Z0-9]{9}\d$", v_upper):
            raise ValueError(f"Invalid global ISIN format: '{value}'")
        return v_upper


class AUMValidationModel(BaseModel):
    """
    Pydantic model validating AMC AUM snapshot inputs.
    """
    amc_code: str = Field(..., min_length=2)
    reporting_date: date
    average_aum_crores: float = Field(..., gt=0.0, description="AAUM must be strictly positive in INR Crores")
    equity_aum_percentage: Optional[float] = Field(None, ge=0.0, le=100.0)
    debt_aum_percentage: Optional[float] = Field(None, ge=0.0, le=100.0)
    hybrid_aum_percentage: Optional[float] = Field(None, ge=0.0, le=100.0)
    checksum: str


# ----------------------------------------------------
# Pipeline Business Logic Validation & Anomaly Checks
# ----------------------------------------------------

def detect_nav_anomaly(current_nav: float, previous_nav: Optional[float], scheme_name: str) -> Dict[str, Any]:
    """
    Validates extreme day-on-day drops (>20%) or sudden updates without corporate action adjustments.
    Returns dynamic evaluation metadata.
    """
    if previous_nav is None or previous_nav <= 0.0:
        return {"is_anomaly": False, "delta_pct": 0.0, "reason": "No historical reference"}

    delta_pct = ((current_nav - previous_nav) / previous_nav) * 100.0
    
    # Anomaly condition: absolute NAV change exceeds 20%
    if abs(delta_pct) >= 20.0:
        return {
            "is_anomaly": True,
            "delta_pct": delta_pct,
            "reason": (
                f"Extreme daily volatility detected for {scheme_name}: "
                f"NAV moved from {previous_nav:.4f} to {current_nav:.4f} ({delta_pct:+.2f}%). "
                f"Possible data entry error, file corruption, or unannounced corporate restructure action"
            )
        }
    
    return {"is_anomaly": False, "delta_pct": delta_pct, "reason": "Clean transition"}


def detect_aum_anomaly(current_aum: float, previous_aum: Optional[float], amc_name: str) -> Dict[str, Any]:
    """
    Identifies if the AMC Assets Under Management dropped or surged by > 30% month-over-month.
    """
    if previous_aum is None or previous_aum <= 0.0:
        return {"is_anomaly": False, "delta_pct": 0.0, "reason": "No previous AUM benchmark record"}

    delta_pct = ((current_aum - previous_aum) / previous_aum) * 100.0
    
    if abs(delta_pct) >= 30.0:
        return {
            "is_anomaly": True,
            "delta_pct": delta_pct,
            "reason": (
                f"Suspicious AUM drift detected for {amc_name}: "
                f"Assets transitioned from {previous_aum:,.2f} Cr to {current_aum:,.2f} Cr ({delta_pct:+.2f}%). "
                f"Threshold limit (30%) exceeded. Investigating data gaps or huge client redemption blocks."
            )
        }
        
    return {"is_anomaly": False, "delta_pct": delta_pct, "reason": "Stable"}


def validate_portfolio_holdings_sum(holdings: List[Dict[str, Any]], ep_margin: float = 0.05) -> Dict[str, Any]:
    """
    Ensures structural allocation totals do not exceed 100%. Allowing a minor epsilon margin (0.05%) 
    for rounding errors in PDF reports or fraction aggregations from AMC portals.
    """
    total_pct = sum(item.get("weight_percentage", 0.0) for item in holdings)
    exceeds_threshold = total_pct > (100.0 + ep_margin)
    
    return {
        "total_holding_percentage": total_pct,
        "is_valid": not exceeds_threshold,
        "error_message": (
            f"Holdings sum of {total_pct:.3f}% exceeds maximum permissible threshold of (100% + {ep_margin:.3f}%)"
            if exceeds_threshold else None
        )
    }


def detect_duplicates_by_checksum(payload: List[Dict[str, Any]], processed_checksums: set) -> List[Dict[str, Any]]:
    """
    Excludes records that trigger matching SHA256 checksums, eliminating downstream double aggregation.
    """
    unique_payload = []
    skipped_count = 0
    
    for record in payload:
        ch = record.get("checksum")
        if ch and ch in processed_checksums:
            skipped_count += 1
            continue
        unique_payload.append(record)
        
    return unique_payload
