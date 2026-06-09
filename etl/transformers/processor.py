# etl/transformers/processor.py
import logging
from datetime import date
from typing import List, Dict, Any, Tuple, Optional
from etl.validators.rules import (
    NAVValidationModel, PortfolioHoldingValidationModel, AUMValidationModel,
    detect_nav_anomaly, detect_aum_anomaly, validate_portfolio_holdings_sum
)

logger = logging.getLogger("ETL_Pipeline.Transformer")

class DataTransformer:
    """
    Transforms raw extracted feeds into strict Pydantic structures.
    Applies data quality, sanity checks, and flags anomalous drop drops.
    """

    def transform_nav_records(
        self, 
        raw_records: List[Dict[str, Any]], 
        historical_nav_map: Dict[str, float] # Maps scheme_code -> previous_nav_float
    ) -> Tuple[List[NAVValidationModel], List[Dict[str, Any]]]:
        """
        Processes a batch of raw NAV records.
        Returns a tuple of (valid_validated_records, validation_failures)
        """
        valid_records = []
        failed_records = []

        for record in raw_records:
            try:
                # 1. Pydantic validation checks (checks format, fields, ISIN pattern)
                validated = NAVValidationModel(**record)
                
                # 2. Check corporate anomaly & sudden moves
                prev_nav = historical_nav_map.get(validated.scheme_code)
                anomaly_meta = detect_nav_anomaly(
                    current_nav=validated.nav_value,
                    previous_nav=prev_nav,
                    scheme_name=validated.scheme_name
                )
                
                if anomaly_meta["is_anomaly"]:
                    logger.warning(
                        f"[VALIDATION_ALERT] {anomaly_meta['reason']}. "
                        "Flagging record for manual compliance inspection, omitting from automated load."
                    )
                    failed_records.append({
                        "record": record,
                        "error": anomaly_meta["reason"],
                        "failure_type": "NAV_ANOMALY"
                    })
                    continue

                valid_records.append(validated)

            except Exception as e:
                failed_records.append({
                    "record": record,
                    "error": str(e),
                    "failure_type": "PYDANTIC_VALIDATION"
                })

        logger.info(
            f"NAV Transformation block completed. Successful: {len(valid_records)} | "
            f"Failures (Format/Anomaly): {len(failed_records)}"
        )
        return valid_records, failed_records

    def transform_holdings(
        self, 
        raw_holdings: List[Dict[str, Any]]
    ) -> Tuple[List[PortfolioHoldingValidationModel], List[Dict[str, Any]]]:
        """
        Processes and validates fund holdings records.
        """
        valid_holdings = []
        failed_holdings = []

        # Group by scheme_code + holding_date to validate percentage sums
        grouped_holdings: Dict[Tuple[str, date], List[Dict[str, Any]]] = {}
        for row in raw_holdings:
            key = (row["scheme_code"], row["holding_date"])
            grouped_holdings.setdefault(key, []).append(row)

        # First validate holdings sums
        for (scheme_code, holding_date), items in grouped_holdings.items():
            sum_check = validate_portfolio_holdings_sum(items)
            if not sum_check["is_valid"]:
                err = sum_check["error_message"]
                logger.error(f"[VALIDATION_ALERT] Portfolio holding aggregate failure: {err}")
                for row in items:
                    failed_holdings.append({
                        "record": row,
                        "error": err,
                        "failure_type": "PERCENTAGE_SUM_EXCEEDED"
                    })
                continue

            # If sum check passes, proceed with individual Pydantic parsing
            for row in items:
                try:
                    val_model = PortfolioHoldingValidationModel(**row)
                    valid_holdings.append(val_model)
                except Exception as e:
                    failed_holdings.append({
                        "record": row,
                        "error": str(e),
                        "failure_type": "PYDANTIC_VALIDATION"
                    })

        return valid_holdings, failed_holdings

    def transform_aum_records(
        self,
        raw_aum_reports: List[Dict[str, Any]],
        historical_aum_map: Dict[str, float] # Maps amc_code -> previous_aum_crores
    ) -> Tuple[List[AUMValidationModel], List[Dict[str, Any]]]:
        """
        Transforms and audits AMC Average Assets Under Management (AUM) listings.
        """
        valid_aums = []
        failed_aums = []

        for row in raw_aum_reports:
            try:
                validated = AUMValidationModel(**row)
                
                # Check for sudden month-over-month jumps/drops > 30%
                prev_aum = historical_aum_map.get(validated.amc_code)
                anomaly_meta = detect_aum_anomaly(
                    current_aum=validated.average_aum_crores,
                    previous_aum=prev_aum,
                    amc_name=validated.amc_code
                )
                
                if anomaly_meta["is_anomaly"]:
                    logger.warning(f"[VALIDATION_ALERT] AUM anomaly on AMC '{validated.amc_code}': {anomaly_meta['reason']}")
                    failed_aums.append({
                        "record": row,
                        "error": anomaly_meta["reason"],
                        "failure_type": "AUM_SHIFT_ANOMALY"
                    })
                    continue
                    
                valid_aums.append(validated)
                
            except Exception as e:
                failed_aums.append({
                    "record": row,
                    "error": str(e),
                    "failure_type": "PYDANTIC_VALIDATION"
                })

        return valid_aums, failed_aums
