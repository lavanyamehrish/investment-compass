# backend/routes/ipos_nfos_sebi.py
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional
import math
import uuid

from backend.database.session import get_db
from backend.models.models import IPOTracker, NFOTracker, SEBIUpdates
from backend.schemas.schemas import PaginatedResponse, IPOTrackerResponse, NFOTrackerResponse, SEBIUpdatesResponse

router = APIRouter(tags=["Market & Regulatory Trackers"])

@router.get("/ipos", response_model=PaginatedResponse[IPOTrackerResponse])
def list_ipos(
    db: Session = Depends(get_db),
    status: Optional[str] = Query(None, description="IPO issue status (e.g. OPEN, CLOSED, UPCOMING)"),
    search: Optional[str] = Query(None, description="Fuzzy match search on company name or listing symbol"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0)
):
    """
    Track initial public offerings (IPOs), listing dates, issues sizes, GMP metrics, and bidding windows.
    """
    query = db.query(IPOTracker)

    if status:
        query = query.filter(func.lower(IPOTracker.status) == status.lower())

    if search:
        query = query.filter(
            func.lower(IPOTracker.company_name).contains(search.lower()) |
            func.lower(IPOTracker.symbol).contains(search.lower())
        )

    # Sort upcoming first, then closed
    query = query.order_by(IPOTracker.open_date.desc())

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

@router.get("/nfos", response_model=PaginatedResponse[NFOTrackerResponse])
def list_nfos(
    db: Session = Depends(get_db),
    category: Optional[str] = Query(None, description="New Fund Category (e.g., Small Cap, Arbitrage)"),
    search: Optional[str] = Query(None, description="Filter matches on scheme name or amc organizer"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0)
):
    """
    Track New Fund Offers (NFOs), active subscription windows, and AMC launching catalog categories.
    """
    query = db.query(NFOTracker)

    if category:
        query = query.filter(func.lower(NFOTracker.category) == category.lower())

    if search:
        query = query.filter(
            func.lower(NFOTracker.scheme_name).contains(search.lower()) |
            func.lower(NFOTracker.amc_name).contains(search.lower())
        )

    query = query.order_by(NFOTracker.open_date.desc())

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

@router.get("/sebi-updates", response_model=PaginatedResponse[SEBIUpdatesResponse])
def list_sebi_updates(
    db: Session = Depends(get_db),
    impact: Optional[str] = Query(None, description="Regulatory impact ranking tier (HIGH, MEDIUM, LOW)"),
    search: Optional[str] = Query(None, description="Identify matches on circular title, circular ID number, or tags"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0)
):
    """
    Fetch and review SEBI legal regulatory circulars, parsed summaries, compliance checklists, and deadlines.
    """
    query = db.query(SEBIUpdates)

    if impact:
        query = query.filter(func.lower(SEBIUpdates.regulatory_impact_level) == impact.lower())

    if search:
        query = query.filter(
            func.lower(SEBIUpdates.title).contains(search.lower()) |
            func.lower(SEBIUpdates.circular_id).contains(search.lower()) |
            func.lower(SEBIUpdates.extracted_summary).contains(search.lower())
        )

    # Sort with newest circulars first
    query = query.order_by(SEBIUpdates.publish_date.desc())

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
