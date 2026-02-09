"""Tests for website generation worker."""

from unittest.mock import patch, MagicMock
import pytest


@pytest.fixture
def mock_lead(sample_lead):
    """Create a mock Lead ORM object."""
    lead = MagicMock()
    for key, value in sample_lead.items():
        setattr(lead, key, value)
    return lead


@pytest.fixture
def mock_dossier(sample_dossier_content):
    """Create a mock Dossier ORM object."""
    dossier = MagicMock()
    dossier.content = sample_dossier_content
    dossier.leadId = "lead-001"
    return dossier


@pytest.fixture
def mock_notify():
    """Mock the webhook notification function."""
    with patch("src.workers.website_generator._notify_node") as mock:
        yield mock


@pytest.fixture
def mock_claude_website():
    """Mock Claude service for website generation."""
    with patch("src.workers.website_generator.claude_service") as mock:
        mock.generate_website.return_value = "<html><body><h1>Test Website</h1></body></html>"
        yield mock


class TestWebsiteGenerator:
    def test_generate_website_success(
        self, mock_db_session, mock_lead, mock_dossier, mock_notify, mock_claude_website
    ):
        """Test successful website generation."""
        # First call returns lead, second returns dossier
        mock_db_session.query.return_value.filter.return_value.first.side_effect = [
            mock_lead,
            mock_dossier,
        ]

        with (
            patch("src.workers.website_generator.get_session", return_value=mock_db_session),
            patch("src.workers.website_generator._save_html_file", return_value="/storage/websites/lead-001.html"),
        ):
            from src.workers.website_generator import generate_website

            task = MagicMock()
            result = generate_website.__wrapped__(task, "lead-001", "exec-001")

            assert result["success"] is True
            assert result["lead_id"] == "lead-001"
            assert "material_id" in result
            assert result["html_path"] == "/storage/websites/lead-001.html"
            mock_claude_website.generate_website.assert_called_once()

    def test_generate_website_no_dossier(
        self, mock_db_session, mock_lead, mock_notify
    ):
        """Test website generation fails when no dossier exists."""
        mock_db_session.query.return_value.filter.return_value.first.side_effect = [
            mock_lead,
            None,  # No dossier
        ]

        with patch("src.workers.website_generator.get_session", return_value=mock_db_session):
            from src.workers.website_generator import generate_website

            task = MagicMock()
            task.retry = MagicMock(side_effect=ValueError("Dossier not found"))

            with pytest.raises(ValueError, match="Dossier not found"):
                generate_website.__wrapped__(task, "lead-001", "exec-001")
