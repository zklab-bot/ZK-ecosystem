"""Tests for health check endpoints."""


def test_health_basic(client):
    """Test basic health endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "zk-ai-workers"


def test_health_detailed(client, mock_celery_app):
    """Test detailed health endpoint."""
    response = client.get("/health/detailed")
    assert response.status_code == 200
    data = response.json()
    assert "dependencies" in data
    assert "database" in data["dependencies"]
    assert "celery" in data["dependencies"]


def test_worker_status(client):
    """Test worker status endpoint."""
    response = client.get("/health/workers")
    assert response.status_code == 200
    data = response.json()
    assert "workers" in data
