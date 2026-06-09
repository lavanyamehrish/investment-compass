# backend/routes/funds.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func
from typing import Optional, List
from datetime import date
import uuid
import math

from backend.database.session import get_db
from backend.models.models import MutualFundScheme, NAVHistory, FundHolding, AMCDirectory
from backend.schemas.schemas import PaginatedResponse, FundResponse, NAVHistoryResponse, FundHoldingResponse

router = APIRouter(prefix="/funds", tags=["Mutual Funds Catalog"])

@router.get("", response_model=PaginatedResponse[FundResponse])
def list_funds(
    db: Session = Depends(get_db),
    search: Optional[str] = Query(None, description="Fuzzy schema search match on scheme name or ISIN code"),
    category: Optional[str] = Query(None, description="Category partition label (e.g., Equity Growth, Debt Index)"),
    amc_id: Optional[uuid.UUID] = Query(None, description="Exact parent AMC UUID directory filter"),
    is_active: Optional[bool] = Query(True, description="Filter active fund items"),
    sort_by: str = Query("scheme_name", description="Field key (scheme_name, scheme_code, launch_date)"),
    sort_dir: str = Query("asc", description="Sorting direction (asc or desc)"),
    limit: int = Query(20, ge=1, le=100, description="Paging page slice capacity count"),
    offset: int = Query(0, ge=0, description="Slice offset skipping value")
):
    """
    Search and find mutual fund schemes, matching specific structural category headers, parent AMC identifiers, and fuzzy matches.
    """
    query = db.query(MutualFundScheme).options(joinedload(MutualFundScheme.amc))

    if is_active is not None:
        query = query.filter(MutualFundScheme.is_active == is_active)

    if category:
        query = query.filter(func.lower(MutualFundScheme.category) == category.lower())

    if amc_id:
        query = query.filter(MutualFundScheme.amc_id == amc_id)

    if search:
        query = query.filter(
            func.lower(MutualFundScheme.scheme_name).contains(search.lower()) |
            func.lower(MutualFundScheme.scheme_code).contains(search.lower()) |
            func.lower(MutualFundScheme.isin_growth).contains(search.lower())
        )

    # Sorted results keys mapping
    valid_sort_fields = {
        "scheme_name": MutualFundScheme.scheme_name,
        "scheme_code": MutualFundScheme.scheme_code,
        "launch_date": MutualFundScheme.launch_date
    }
    
    sort_field = valid_sort_fields.get(sort_by, MutualFundScheme.scheme_name)
    if sort_dir.lower() == "desc":
        query = query.order_by(sort_field.desc())
    else:
        query = query.order_by(sort_field.asc())

    # Calculate pagination totals
    total_records = query.count()
    results = query.offset(offset).limit(limit).all()

    total_pages = math.ceil(total_records / limit) if total_records > 0 else 0
    current_page = (offset // limit) + 1

    return {
        "items": results,
        "pagination": {
            "total_records": total_records,
            "limit": limit,
            "offset": offset,
            "total_pages": total_pages,
            "current_page": current_page
        }
    }

@router.get("/{id}", response_model=FundResponse)
def get_fund(id: uuid.UUID, db: Session = Depends(get_db)):
    """
    Fetch exact details of a single Mutual Fund, loading its parent AMC meta properties cleanly.
    """
    fund = db.query(MutualFundScheme).options(joinedload(MutualFundScheme.amc)).filter(MutualFundScheme.id == id).first()
    if not fund:
        raise HTTPException(status_code=404, detail="The requested Mutual Fund scheme could not be found.")
    return fund

@router.get("/{id}/nav-history", response_model=PaginatedResponse[NAVHistoryResponse])
def get_fund_nav_history(
    id: uuid.UUID,
    db: Session = Depends(get_db),
    start_date: Optional[date] = Query(None, description="Cutoff start date (YYYY-MM-DD) for historical values"),
    end_date: Optional[date] = Query(None, description="Cutoff end date (YYYY-MM-DD) for historical values"),
    sort_dir: str = Query("desc", description="Time sorting direction: 'desc' (newest first) or 'asc' (oldest first)"),
    limit: int = Query(30, ge=1, le=500, description="Paging list capacity"),
    offset: int = Query(0, ge=0)
):
    """
    Fetch Range-Partitioned daily historical Net Asset Values (NAV) for a specified fund id.
    """
    # Ensure scheme exists first
    fund_exists = db.query(MutualFundScheme.id).filter(MutualFundScheme.id == id).first()
    if not fund_exists:
        raise HTTPException(status_code=404, detail="Mutual Fund scheme with matching identifier not discovered.")

    query = db.query(NAVHistory).filter(NAVHistory.scheme_id == id)

    # Date ranges logic
    if start_date:
        query = query.filter(NAVHistory.nav_date >= start_date)
    if end_date:
        query = query.filter(NAVHistory.nav_date <= end_date)

    if sort_dir.lower() == "asc":
        query = query.order_by(NAVHistory.nav_date.asc())
    else:
        query = query.order_by(NAVHistory.nav_date.desc())

    total_records = query.count()
    results = query.offset(offset).limit(limit).all()

    total_pages = math.ceil(total_records / limit) if total_records > 0 else 0
    current_page = (offset // limit) + 1

    return {
        "items": results,
        "pagination": {
            "total_records": total_records,
            "limit": limit,
            "offset": offset,
            "total_pages": total_pages,
            "current_page": current_page
        }
    }

@router.get("/{id}/holdings", response_model=PaginatedResponse[FundHoldingResponse])
def get_fund_holdings(
    id: uuid.UUID,
    db: Session = Depends(get_db),
    sector: Optional[str] = Query(None, description="Filter list by sector classifications (e.g. Financial Services)"),
    search: Optional[str] = Query(None, description="Fuzzy match search on exact company name or ISIN security tag"),
    sort_by: str = Query("weight_percentage", description="Rank sorting key: 'weight_percentage' (concentration size) or 'company_name'"),
    sort_dir: str = Query("desc", description="Sorting direction: 'desc' (concentrated largest weight first) or 'asc'"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    """
    Browse fund holding portfolios details, reporting individual weight allocations, allocations sectors, and shares.
    """
    # Ensure scheme exists first
    fund_exists = db.query(MutualFundScheme.id).filter(MutualFundScheme.id == id).first()
    if not fund_exists:
        raise HTTPException(status_code=404, detail="Mutual Fund scheme with matching identifier not discovered.")

    query = db.query(FundHolding).filter(FundHolding.scheme_id == id)

    if sector:
        query = query.filter(func.lower(FundHolding.sector_name) == sector.lower())

    if search:
        query = query.filter(
            func.lower(FundHolding.company_name).contains(search.lower()) |
            func.lower(FundHolding.security_isin).contains(search.lower())
        )

    # Sort holdings validation
    valid_sort_fields = {
        "weight_percentage": FundHolding.weight_percentage,
        "company_name": FundHolding.company_name
    }
    
    sort_field = valid_sort_fields.get(sort_by, FundHolding.weight_percentage)
    if sort_dir.lower() == "asc":
        query = query.order_by(sort_field.asc())
    else:
        query = query.order_by(sort_field.desc())

    total_records = query.count()
    results = query.offset(offset).limit(limit).all()

    total_pages = math.ceil(total_records / limit) if total_records > 0 else 0
    current_page = (offset // limit) + 1

    return {
        "items": results,
        "pagination": {
            "total_records": total_records,
            "limit": limit,
            "offset": offset,
            "total_pages": total_pages,
            "current_page": current_page
        }
    }
