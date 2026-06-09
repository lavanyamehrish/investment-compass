# backend/tests/test_api.py
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import uuid

from backend.main import app
from backend.database.session import get_db
from backend.models.models import Base, AMCDirectory, MutualFundScheme

# Setup an isolated, in-memory SQLite database connection for test runs
SQLALCHEMY_DATABASE_URL = "sqlite:///./test_database.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="module")
def setup_db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    
    # Seed mock data for verification test cases
    mock_amc = AMCDirectory(
        id=uuid.UUID("4c81f7ba-6dd0-482a-a9f4-bc094bb814bc"),
        amc_code="PPFAS_AMC",
        name="Parag Parikh Financial Advisory Services",
        registration_num="MF/069/13/02",
        website="https://amc.ppfas.com"
    )
    db.add(mock_amc)
    db.commit()

    mock_fund = MutualFundScheme(
        id=uuid.UUID("d1e44ffd-66c3-4d43-982c-49779dfebdcb"),
        scheme_code="PPFAS_FLEXI",
        amc_id=mock_amc.id,
        scheme_name="Parag Parikh Flexi Cap Fund - Growth",
        category="Equity Growth",
        isin_growth="INF200K01018"
    )
    db.add(mock_fund)
    db.commit()
    
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)

@pytest.fixture
def client(setup_db):
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()
            
    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_healthcheck_endpoint(client):
    """
    Ensures key service status checks report successfully when DB is active.
    """
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"
    assert response.json()["database_connected"] is True


def test_list_amcs_with_fuzzy_search(client):
    """
    Validates filtering AMCs by name queries and returns matching lists.
    """
    response = client.get("/api/amcs?search=Parag")
    assert response.status_code == 200
    data = response.json()
    assert len(data["items"]) == 1
    assert data["items"][0]["name"] == "Parag Parikh Financial Advisory Services"
    assert data["pagination"]["total_records"] == 1


def test_get_single_amc_by_id(client):
    """
    Verifies detailed AMC properties loads matching specific UUID query values.
    """
    # Valid identifier search
    response = client.get("/api/amcs/4c81f7ba-6dd0-482a-a9f4-bc094bb814bc")
    assert response.status_code == 200
    assert response.json()["name"] == "Parag Parikh Financial Advisory Services"

    # Non-existing uuid query checks
    random_uuid = str(uuid.uuid4())
    bad_response = client.get(f"/api/amcs/{random_uuid}")
    assert bad_response.status_code == 404


def test_list_funds_with_category_filtering(client):
    """
    Checks if listings can segment matching Category options.
    """
    response = client.get("/api/funds?category=Equity Growth")
    assert response.status_code == 200
    data = response.json()
    assert len(data["items"]) == 1
    assert data["items"][0]["scheme_name"] == "Parag Parikh Flexi Cap Fund - Growth"
