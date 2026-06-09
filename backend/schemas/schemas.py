# backend/schemas/schemas.py
from datetime import datetime, date
from typing import List, Optional, Generic, TypeVar
from pydantic import BaseModel, Field, EmailStr
from pydantic.generics import GenericModel
import uuid

T = TypeVar('T')

# ----------------- PAGINATION ENVELOPES -----------------
class PageMetadata(BaseModel):
    total_records: int = Field(..., description="Total records matching filters in the database")
    limit: int = Field(..., description="Max number of items returned in this page")
    offset: int = Field(..., description="Skip size used")
    total_pages: int = Field(..., description="Result pages available based on total matches")
    current_page: int = Field(..., description="Index indicator of requested slice")

class PaginatedResponse(GenericModel, Generic[T]):
    items: List[T]
    pagination: PageMetadata

# ----------------- USER & PROFILE SCHEMAS -----------------
class UserProfileBase(BaseModel):
    first_name: str
    last_name: str
    phone: Optional[str] = None
    pan_number: Optional[str] = Field(None, pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$")
    tax_status: str = "RESIDENT_INDIVIDUAL"

class UserProfileResponse(UserProfileBase):
    id: uuid.UUID
    user_id: uuid.UUID
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class UserResponse(BaseModel):
    id: uuid.UUID
    email: EmailStr
    role: str = "USER"
    is_active: bool
    created_at: datetime
    profile: Optional[UserProfileResponse] = None

    class Config:
        from_attributes = True

# ----------------- SECURITY & HYDRATION SCHEMAS -----------------
class UserPreferencesResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    alert_preferences: str
    portfolio_settings: str
    risk_profile: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class UserSessionResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    is_active: bool
    login_at: datetime
    last_activity_at: datetime

    class Config:
        from_attributes = True

class UserPreferencesUpdate(BaseModel):
    alert_preferences: Optional[str] = None
    portfolio_settings: Optional[str] = None
    risk_profile: Optional[str] = None

class UserRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8)
    first_name: str
    last_name: str
    phone: Optional[str] = None
    pan_number: Optional[str] = Field(None, pattern=r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$")
    tax_status: str = "RESIDENT_INDIVIDUAL"
    risk_profile: str = "MODERATE"

class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class GoogleOAuthRequest(BaseModel):
    id_token: str

class UserHydratedResponse(BaseModel):
    id: uuid.UUID
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime
    profile: Optional[UserProfileResponse] = None
    preferences: Optional[UserPreferencesResponse] = None

    class Config:
        from_attributes = True

# ----------------- AMC INTERACTIVE SCHEMAS -----------------
class AMCBase(BaseModel):
    amc_code: str
    name: str
    registration_num: Optional[str] = None
    website: Optional[str] = None

class AMCResponse(AMCBase):
    id: uuid.UUID
    is_active: bool
    created_at: datetime
    funds_count: Optional[int] = 0

    class Config:
        from_attributes = True

# ----------------- FUNDS SCHEMAS -----------------
class FundBase(BaseModel):
    scheme_code: str
    scheme_name: str
    category: str
    isin_growth: Optional[str] = None
    launch_date: Optional[date] = None
    benchmark_name: Optional[str] = None

class FundResponse(FundBase):
    id: uuid.UUID
    amc_id: uuid.UUID
    is_active: bool
    amc: Optional[AMCBase] = None

    class Config:
        from_attributes = True

# ----------------- TIME-SERIES NAV SCHEMAS -----------------
class NAVHistoryBase(BaseModel):
    nav_date: date
    nav_value: float = Field(..., gt=0.0)

class NAVHistoryResponse(NAVHistoryBase):
    id: uuid.UUID
    scheme_id: uuid.UUID

    class Config:
        from_attributes = True

# ----------------- FUND HOLDINGS SCHEMAS -----------------
class FundHoldingBase(BaseModel):
    holding_date: date
    company_name: str
    security_isin: Optional[str] = None
    weight_percentage: float = Field(..., gt=0.0, le=100.0)
    sector_name: Optional[str] = None

class FundHoldingResponse(FundHoldingBase):
    id: uuid.UUID
    scheme_id: uuid.UUID

    class Config:
        from_attributes = True

# ----------------- IPO/NFO/SEBI TRACKERS -----------------
class IPOTrackerResponse(BaseModel):
    id: uuid.UUID
    company_name: str
    symbol: Optional[str] = None
    issue_size_crores: Optional[float] = None
    price_band_min: Optional[float] = None
    price_band_max: Optional[float] = None
    open_date: Optional[date] = None
    close_date: Optional[date] = None
    gmp_approx: Optional[float] = None
    status: str

    class Config:
        from_attributes = True

class NFOTrackerResponse(BaseModel):
    id: uuid.UUID
    amc_name: Optional[str] = None
    scheme_name: Optional[str] = None
    category: Optional[str] = None
    open_date: Optional[date] = None
    close_date: Optional[date] = None

    class Config:
        from_attributes = True

class SEBIUpdatesResponse(BaseModel):
    id: uuid.UUID
    circular_id: str
    publish_date: date
    title: str
    category: str
    extracted_summary: Optional[str] = None
    regulatory_impact_level: Optional[str] = None
    compliance_deadline: Optional[date] = None

    class Config:
        from_attributes = True


# ----------------- AMC QUALITY SCORE ENGINE SCHEMAS -----------------
class AMCScoreBreakdown(BaseModel):
    performance: float
    risk_adjusted: float
    manager_stability: float
    expense: float
    aum_growth: float

class AMCScoreResponse(BaseModel):
    amc_id: uuid.UUID
    amc_name: str
    overall_score: float
    ranking: int
    total_amcs: int
    score_breakdown: AMCScoreBreakdown
    pros: List[str]
    cons: List[str]

    class Config:
        from_attributes = True

