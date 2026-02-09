"""Tests for dossier generation worker."""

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
def mock_notify():
    """Mock the webhook notification function."""
    with patch("src.workers.dossier_generator._notify_node") as mock:
        yield mock


@pytest.fixture
def mock_claude(sample_dossier_content):
    """Mock the Claude service."""
    with patch("src.workers.dossier_generator.claude_service") as mock:
        mock.generate_dossier.return_value = sample_dossier_content
        yield mock


class TestDossierGenerator:
    def test_generate_dossier_success(
        self, mock_db_session, mock_lead, mock_notify, mock_claude, sample_dossier_content
    ):
        """Test successful dossier generation."""
        mock_db_session.query.return_value.filter.return_value.first.return_value = mock_lead

        with patch("src.workers.dossier_generator.get_session", return_value=mock_db_session):
            from src.workers.dossier_generator import generate_dossier

            # Call the underlying function (not as Celery task)
            task = MagicMock()
            task.retry = MagicMock(side_effect=Exception("retry"))

            result = generate_dossier.__wrapped__(
                task, "lead-001", "exec-001"
            )

            assert result["success"] is True
            assert result["lead_id"] == "lead-001"
            assert result["generated_by"] == "CLAUDE"
            mock_claude.generate_dossier.assert_called_once()
            mock_db_session.add.assert_called_once()
            mock_db_session.commit.assert_called()

    def test_generate_dossier_claude_fallback_to_gemini(
        self, mock_db_session, mock_lead, mock_notify, sample_dossier_content
    ):
        """Test fallback to Gemini when Claude fails."""
        mock_db_session.query.return_value.filter.return_value.first.return_value = mock_lead

        with (
            patch("src.workers.dossier_generator.get_session", return_value=mock_db_session),
            patch("src.workers.dossier_generator.claude_service") as mock_claude,
            patch("src.workers.dossier_generator.gemini_service") as mock_gemini,
        ):
            mock_claude.generate_dossier.side_effect = Exception("Claude API error")
            mock_gemini.generate_dossier.return_value = sample_dossier_content

            task = MagicMock()
            result = generate_dossier.__wrapped__(task, "lead-001", "exec-001")

            assert result["success"] is True
            assert result["generated_by"] == "GEMINI"
            mock_gemini.generate_dossier.assert_called_once()

    def test_generate_dossier_lead_not_found(
        self, mock_db_session, mock_notify
    ):
        """Test dossier generation with non-existent lead."""
        mock_db_session.query.return_value.filter.return_value.first.return_value = None

        with patch("src.workers.dossier_generator.get_session", return_value=mock_db_session):
            task = MagicMock()
            task.retry = MagicMock(side_effect=ValueError("Lead not found"))

            with pytest.raises(ValueError, match="Lead .* not found"):
                generate_dossier.__wrapped__(task, "nonexistent", "exec-001")


# Import at module level after patches are set up
from src.workers.dossier_generator import generate_dossier
