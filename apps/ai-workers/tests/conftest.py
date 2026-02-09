"""Shared test fixtures for AI Workers tests."""

import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient


@pytest.fixture
def mock_db_session():
    """Create a mock database session."""
    session = MagicMock()
    session.query.return_value.filter.return_value.first.return_value = None
    session.commit.return_value = None
    session.close.return_value = None
    return session


@pytest.fixture
def mock_celery_app():
    """Mock the Celery application."""
    with patch("src.celery_app.celery_app") as mock:
        mock.control.ping.return_value = [{"worker1": {"ok": "pong"}}]
        mock.control.inspect.return_value.active.return_value = {}
        mock.control.inspect.return_value.reserved.return_value = {}
        mock.control.inspect.return_value.stats.return_value = {}
        yield mock


@pytest.fixture
def client(mock_db_session, mock_celery_app):
    """Create a FastAPI test client with mocked dependencies."""
    from src.services.database import get_db

    def override_get_db():
        yield mock_db_session

    from src.main import app

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def sample_lead():
    """Sample lead data for tests."""
    return {
        "id": "lead-001",
        "name": "Test Business",
        "businessName": "Test Business LTDA",
        "email": "test@business.com",
        "phone": "(11) 99999-0001",
        "address": "Rua Teste, 123",
        "city": "São Paulo",
        "category": "Restaurante",
        "rating": 4.5,
        "reviewCount": 100,
        "website": "https://testbusiness.com",
        "status": "DISCOVERED",
    }


@pytest.fixture
def sample_dossier_content():
    """Sample dossier content."""
    return {
        "summary": "A well-established restaurant in São Paulo.",
        "services": ["Delivery", "Dine-in", "Takeout"],
        "differentiators": ["Award-winning chef", "Organic ingredients"],
        "brandTone": "Professional yet welcoming",
        "faq": [
            {"question": "What cuisine?", "answer": "Contemporary Brazilian"},
        ],
        "seoKeywords": ["restaurante são paulo", "comida brasileira"],
        "marketScore": 7.5,
    }
