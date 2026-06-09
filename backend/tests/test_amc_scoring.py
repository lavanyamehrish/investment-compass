# backend/tests/test_amc_scoring.py
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import uuid

from backend.main import app
from backend.database.session import get_db
from backend.models.models import Base, AMCDirectory, MutualFundScheme
from backend.services.amc_scoring import calculate_amc_score, rank_amcs, calculate_all_amc_scores

SQLALCHEMY_DATABASE_URL = "sqlite:///./test_scoring_database.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="module")
def setup_scoring_db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    
    # We let testing trigger the automatic seeding or seed custom items
    # But let's verify that the JIT autoseed behaves flawlessly
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)

@pytest.fixture
def scoring_client(setup_scoring_db):
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()
            
    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_autoseed_generation():
    """
    Ensures empty database dynamically initializes with verified Indian AMCs.
    """
    db = TestingSessionLocal()
    try:
        # Before calculation, empty directory counts are 0
        assert db.query(AMCDirectory).count() == 0
        
        # Rankings trigger dynamic seed
        rankings = rank_amcs(db)
        assert len(rankings) == 3
        assert db.query(AMCDirectory).count() == 3
        assert db.query(MutualFundScheme).count() == 7
    finally:
        db.close()


def test_calculate_amc_score_determinism():
    """
    Validates that calculating individual score handles weighting targets and is perfectly reproducible.
    """
    db = TestingSessionLocal()
    try:
        amc = db.query(AMCDirectory).first()
        assert amc is not None
        
        res1 = calculate_amc_score(amc.id, db)
        res2 = calculate_amc_score(amc.id, db)
        
        # Verify score keys
        assert "overall_score" in res1
        assert "score_breakdown" in res1
        assert "pros" in res1
        assert "cons" in res1
        
        # Verify total = breakdown sum
        bd = res1["score_breakdown"]
        score_sum = bd["performance"] + bd["risk_adjusted"] + bd["manager_stability"] + bd["expense"] + bd["aum_growth"]
        assert abs(res1["overall_score"] - score_sum) < 0.1
        
        # Verify determinism
        assert res1["overall_score"] == res2["overall_score"]
        assert res1["score_breakdown"] == res2["score_breakdown"]
        assert res1["pros"] == res2["pros"]
        assert res1["cons"] == res2["cons"]
    finally:
        db.close()


def test_ranking_and_all_calculation():
    """
    Ensures bulk scores and global descending sorted list of scores matches ranking.
    """
    db = TestingSessionLocal()
    try:
        # Clear out amc_scores to test fresh calculation
        all_res = calculate_all_amc_scores(db)
        assert len(all_res) == 3
        
        rankings = rank_amcs(db)
        assert len(rankings) == 3
        
        # Descending sorted check
        scores = [r["overall_score"] for r in rankings]
        assert scores == sorted(scores, reverse=True)
        
        # Unique ranks
        assert rankings[0]["ranking"] == 1
        assert rankings[1]["ranking"] == 2
        assert rankings[2]["ranking"] == 3
    finally:
        db.close()


def test_rest_api_get_score(scoring_client):
    """
    Tests REST retrieval endpoint: GET /api/amcs/{id}/score
    """
    db = TestingSessionLocal()
    try:
        amc = db.query(AMCDirectory).first()
        amc_uuid = str(amc.id)
    finally:
        db.close()
        
    response = scoring_client.get(f"/api/amcs/{amc_uuid}/score")
    assert response.status_code == 200
    data = response.json()
    assert data["amc_name"] is not None
    assert "overall_score" in data
    assert "score_breakdown" in data
    
    # Check invalid uuid yields 404
    bad_uuid = str(uuid.uuid4())
    bad_response = scoring_client.get(f"/api/amcs/{bad_uuid}/score")
    assert bad_response.status_code == 404


def test_rest_api_get_rankings(scoring_client):
    """
    Tests REST rankings endpoint: GET /api/amcs/rankings
    """
    response = scoring_client.get("/api/amcs/rankings")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) == 3
    assert data[0]["overall_score"] >= data[1]["overall_score"]
