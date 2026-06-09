# etl/loaders/database_upsert.py
import logging
from typing import List, Dict, Any, Type
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.dialects.postgresql import insert
from etl.config.setting import settings
from etl.models.database import Base, NAVHistory, FundHolding, AMCDirectory, MutualFund, SEBIUpdates, AMCAUMHistory

logger = logging.getLogger("ETL_Pipeline.Loader")

class DatabaseUpsertLoader:
    """
    Manages high-throughput database operations.
    Implements transaction-wrapped bulk upserts (ON CONFLICT DO UPDATE) 
    using SQLAlchemy's native Postgres Dialect to avoid row-by-row writes.
    """
    
    def __init__(self, db_url: str = settings.DATABASE_URL):
        self.engine = create_engine(db_url, pool_size=10, max_overflow=20, pool_pre_ping=True)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)

    def create_tables(self):
        """
        Initializes schema models in the target database.
        """
        logger.info("Verifying database schema initialization...")
        Base.metadata.create_all(bind=self.engine)

    def get_session(self) -> Session:
        return self.SessionLocal()

    def bulk_upsert_nav_history(self, validated_nav_models: List[Any], batch_size: int = settings.NAV_BATCH_SIZE) -> int:
        """
        Executes transactional bulk upsert targeting 'nav_history' table in chunks.
        Prevents duplicates by relying on the unique composite constraint (fund_id, nav_date).
        """
        if not validated_nav_models:
            return 0
            
        logger.info(f"Preparing bulk upsert of {len(validated_nav_models)} daily NAV records in batches of {batch_size}...")
        
        # Parse Pydantic validated objects back into dictionaries matching SQLAlchemy columns
        raw_rows = [
            {
                "fund_id": row.scheme_code, # In a complete system, mapped to DB primary keys
                "nav_date": row.nav_date,
                "nav_value": row.nav_value,
                "repurchase_price": row.repurchase_price,
                "sale_price": row.sale_price,
                "checksum": row.checksum,
                "ingestion_source": "AMFI_FEED",
                "lineage_timestamp": datetime.utcnow()
            }
            # Note: imported datetime on-demand below or inside function to guarantee compatibility
            for row in validated_nav_models
        ]
        
        from datetime import datetime
        for i in range(len(raw_rows)):
            raw_rows[i]["lineage_timestamp"] = datetime.utcnow()

        total_upserted = 0
        session = self.get_session()
        
        try:
            # Chunking loop
            for chunk_idx in range(0, len(raw_rows), batch_size):
                chunk = raw_rows[chunk_idx : chunk_idx + batch_size]
                
                # 1. State compilation of Postgres-specific Bulk Insert statement
                stmt = insert(NAVHistory).values(chunk)
                
                # 2. Establish "ON CONFLICT (fund_id, nav_date) DO UPDATE" mapping rule
                upsert_stmt = stmt.on_conflict_do_update(
                    constraint="uq_fund_nav_date",
                    set_={
                        "nav_value": stmt.excluded.nav_value,
                        "repurchase_price": stmt.excluded.repurchase_price,
                        "sale_price": stmt.excluded.sale_price,
                        "checksum": stmt.excluded.checksum,
                        "lineage_timestamp": stmt.excluded.lineage_timestamp
                    }
                )
                
                # 3. Session transaction execute
                session.execute(upsert_stmt)
                session.commit()
                total_upserted += len(chunk)
                
            logger.info(f"Database Load completed: Bulk upserted a total of {total_upserted} rows into nav_history Table.")
            return total_upserted
            
        except Exception as e:
            session.rollback()
            logger.error(f"Transaction failure during NAV history bulk upsert: {str(e)}")
            raise e
        finally:
            session.close()

    def bulk_upsert_fund_holdings(self, validated_holdings: List[Any]) -> int:
        """
        Executes bulk upserts targeting 'fund_holdings' table.
        Asserts unique constraints (fund_id, holding_date, company_name) to avoid duplicating portfolios of active schemes.
        """
        if not validated_holdings:
            return 0
            
        from datetime import datetime
        raw_rows = [
            {
                "fund_id": int(h.scheme_code),
                "holding_date": h.holding_date,
                "company_name": h.company_name,
                "security_isin": h.security_isin,
                "exchange_ticker": h.exchange_ticker,
                "weight_percentage": h.weight_percentage,
                "sectors_classification": h.sectors_classification,
                "quantity_held": h.quantity_held,
                "market_value_inr": h.market_value_inr,
                "checksum": h.checksum,
                "ingestion_source": "CAMS_REGISTRAR",
                "lineage_timestamp": datetime.utcnow()
            }
            for h in validated_holdings
        ]
        
        session = self.get_session()
        try:
            stmt = insert(FundHolding).values(raw_rows)
            upsert_stmt = stmt.on_conflict_do_update(
                constraint="uq_fund_holding_security",
                set_={
                    "security_isin": stmt.excluded.security_isin,
                    "exchange_ticker": stmt.excluded.exchange_ticker,
                    "weight_percentage": stmt.excluded.weight_percentage,
                    "sectors_classification": stmt.excluded.sectors_classification,
                    "quantity_held": stmt.excluded.quantity_held,
                    "market_value_inr": stmt.excluded.market_value_inr,
                    "checksum": stmt.excluded.checksum,
                    "lineage_timestamp": stmt.excluded.lineage_timestamp
                }
            )
            session.execute(upsert_stmt)
            session.commit()
            logger.info(f"Database Load completed: Bulk upserted {len(raw_rows)} records into fund_holdings.")
            return len(raw_rows)
        except Exception as e:
            session.rollback()
            logger.error(f"Transaction aborted during holdings bulk index: {str(e)}")
            raise e
        finally:
            session.close()

    def bulk_upsert_sebi_updates(self, parsed_circulars: List[Dict[str, Any]]) -> int:
        """
        Bulk upserts SEBI updates based on circular_id unique index. Highly critical for regulatory RAG pipeline triggers.
        """
        if not parsed_circulars:
            return 0
            
        session = self.get_session()
        try:
            stmt = insert(SEBIUpdates).values(parsed_circulars)
            upsert_stmt = stmt.on_conflict_do_update(
                index_elements=["circular_id"],
                set_={
                    "title": stmt.excluded.title,
                    "category": stmt.excluded.category,
                    "source_pdf_url": stmt.excluded.source_pdf_url,
                    "extracted_summary": stmt.excluded.extracted_summary,
                    "regulatory_impact_level": stmt.excluded.regulatory_impact_level,
                    "compliance_deadline": stmt.excluded.compliance_deadline,
                    "checksum": stmt.excluded.checksum,
                    "lineage_timestamp": stmt.excluded.lineage_timestamp
                }
            )
            session.execute(upsert_stmt)
            session.commit()
            logger.info(f"Database Load completed: Loaded {len(parsed_circulars)} regulatory circular updates.")
            return len(parsed_circulars)
        except Exception as e:
            session.rollback()
            logger.error(f"Transaction failure in SEBI circulars upsert: {str(e)}")
            raise e
        finally:
            session.close()
            
    def bulk_upsert_amc_aum(self, validated_auma: List[Any]) -> int:
        """
        Bulk upserts AAUM records based on amc_id + reporting_date constraints.
        """
        if not validated_auma:
            return 0
            
        from datetime import datetime
        raw_rows = []
        # Simulate AMC registration mappings (e.g. code "SBIMF" maps to id 1)
        amc_code_to_id = {"SBIMF": 1, "HDFCMF": 2, "PPFASMF": 3}
        
        for record in validated_auma:
            amc_id = amc_code_to_id.get(record.amc_code.upper().strip(), 1)
            raw_rows.append({
                "amc_id": amc_id,
                "reporting_date": record.reporting_date,
                "average_aum_crores": record.average_aum_crores,
                "equity_aum_percentage": record.equity_aum_percentage,
                "debt_aum_percentage": record.debt_aum_percentage,
                "hybrid_aum_percentage": record.hybrid_aum_percentage,
                "checksum": record.checksum,
                "lineage_timestamp": datetime.utcnow()
            })
            
        session = self.get_session()
        try:
            stmt = insert(AMCAUMHistory).values(raw_rows)
            upsert_stmt = stmt.on_conflict_do_update(
                constraint="uq_amc_reporting_date",
                set_={
                    "average_aum_crores": stmt.excluded.average_aum_crores,
                    "equity_aum_percentage": stmt.excluded.equity_aum_percentage,
                    "debt_aum_percentage": stmt.excluded.debt_aum_percentage,
                    "hybrid_aum_percentage": stmt.excluded.hybrid_aum_percentage,
                    "checksum": stmt.excluded.checksum,
                    "lineage_timestamp": stmt.excluded.lineage_timestamp
                }
            )
            session.execute(upsert_stmt)
            session.commit()
            return len(raw_rows)
        except Exception as e:
            session.rollback()
            logger.error(f"Transaction aborted on AMC AUM loading: {str(e)}")
            raise e
        finally:
            session.close()
