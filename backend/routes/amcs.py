# backend/routes/amcs.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
import uuid
import math

from backend.database.session import get_db
from backend.models.models import AMCDirectory, MutualFundScheme
from backend.schemas.schemas import PaginatedResponse, AMCResponse, AMCScoreResponse
from backend.services.amc_scoring import calculate_amc_score, rank_amcs

router = APIRouter(prefix="/amcs", tags=["AMC Directories"])

@router.get("", response_model=PaginatedResponse[AMCResponse])
def list_amcs(
    db: Session = Depends(get_db),
    search: Optional[str] = Query(None, description="Fuzzy match filter on AMC name or registration keys"),
    is_active: Optional[bool] = Query(True, description="Filter active amcs directory records"),
    sort_by: str = Query("name", description="Field identifier to sort by (name, amc_code, created_at)"),
    sort_dir: str = Query("asc", description="Sorting direction (asc or desc)"),
    limit: int = Query(20, ge=1, le=100, description="Max amount of items returned as a single slice"),
    offset: int = Query(0, ge=0, description="Offset offset parameter to skip")
):
    """
    Search and list Asset Management Companies with dynamic filter, sorting bounds, and standard paging metrics.
    """
    query = db.query(
        AMCDirectory, 
        func.count(MutualFundScheme.id).label("funds_count")
    ).outerjoin(MutualFundScheme).group_by(AMCDirectory.id)

    # Dynamic Filter mapping
    if is_active is not None:
        query = query.filter(AMCDirectory.is_active == is_active)

    if search:
        # Implements a standard LIKE pattern. On fully tuned PG layers, pg_trgm is triggered dynamically here.
        query = query.filter(
            func.lower(AMCDirectory.name).contains(search.lower()) |
            func.lower(AMCDirectory.amc_code).contains(search.lower())
        )

    # Sort validation controls
    valid_sort_fields = {
        "name": AMCDirectory.name,
        "amc_code": AMCDirectory.amc_code,
        "created_at": AMCDirectory.created_at
    }
    
    sort_field = valid_sort_fields.get(sort_by, AMCDirectory.name)
    if sort_dir.lower() == "desc":
        query = query.order_by(sort_field.desc())
    else:
        query = query.order_by(sort_field.asc())

    # Count total matched records for dynamic offset validation
    total_records = query.count()
    
    # Slice the result set
    results = query.offset(offset).limit(limit).all()

    # Model reconstruction
    items = []
    for amc, funds_count in results:
        resp = AMCResponse.from_orm(amc)
        resp.funds_count = funds_count
        items.append(resp)

    # Calculate pagination details
    total_pages = math.ceil(total_records / limit) if total_records > 0 else 0
    current_page = (offset // limit) + 1

    return {
        "items": items,
        "pagination": {
            "total_records": total_records,
            "limit": limit,
            "offset": offset,
            "total_pages": total_pages,
            "current_page": current_page
        }
    }


@router.get("/rankings", response_model=List[AMCScoreResponse])
def get_amc_quality_rankings(db: Session = Depends(get_db)):
    """
    Retrieve deterministic global rankings of all active AMCs
    ordered from highest quality score down.
    """
    try:
        return rank_amcs(db)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch global AMC quality rankings: {str(e)}"
        )


@router.get("/{id}", response_model=AMCResponse)
def get_amc(id: uuid.UUID, db: Session = Depends(get_db)):
    """
    Retrieve single AMC details matching a unique ID UUID key.
    """
    result = db.query(
        AMCDirectory, 
        func.count(MutualFundScheme.id).label("funds_count")
    ).outerjoin(MutualFundScheme).filter(AMCDirectory.id == id).group_by(AMCDirectory.id).first()
    
    if not result:
        raise HTTPException(status_code=404, detail="Requested Asset Management Company (AMC) identifier not found.")
    
    amc, funds_count = result
    response_model = AMCResponse.from_orm(amc)
    response_model.funds_count = funds_count
    return response_model


@router.get("/{id}/score", response_model=AMCScoreResponse)
def get_amc_quality_score(id: uuid.UUID, db: Session = Depends(get_db)):
    """
    Retrieve single AMC holistic quality score and breakdown targets.
    """
    try:
        return calculate_amc_score(id, db)
    except ValueError as val_err:
        raise HTTPException(status_code=404, detail=str(val_err))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to calculate quality score metrics for AMC: {str(e)}"
        )

