import logging
import os
from uuid import uuid4

import httpx

from src.celery_app import celery_app
from src.config import settings
from src.services.database import get_session
from src.models.schema import Lead, Dossier, Material, MaterialType, LeadStatus
from src.services.claude_service import claude_service
from src.utils.validators import validate_website_html

logger = logging.getLogger(__name__)


def _notify_node(event: str, payload: dict) -> None:
    """Send webhook notification to Node.js API Gateway."""
    try:
        httpx.post(
            f"{settings.node_api_url}/api/webhooks/worker-status",
            json=payload,
            timeout=settings.webhook_timeout,
        )
    except Exception as e:
        logger.warning(f"Webhook notification failed ({event}): {e}")


def _save_html_file(lead_id: str, html_content: str) -> str:
    """Save HTML content to filesystem and return the file path."""
    storage_dir = os.path.join(settings.storage_base_path, "websites")
    os.makedirs(storage_dir, exist_ok=True)

    filename = f"{lead_id}.html"
    filepath = os.path.join(storage_dir, filename)

    with open(filepath, "w", encoding="utf-8") as f:
        f.write(html_content)

    logger.debug(f"HTML saved to {filepath}")
    return f"/storage/websites/{filename}"


@celery_app.task(
    name="generate-website",
    bind=True,
    max_retries=3,
    default_retry_delay=90,
    acks_late=True,
)
def generate_website(self, lead_id: str, execution_id: str = None):
    """
    Generate a premium HTML website for a lead using its dossier.

    Pipeline:
    1. Load lead + dossier from database
    2. Generate website HTML via Claude
    3. Validate generated HTML
    4. Save HTML file to storage
    5. Create Material record in database
    6. Update lead status
    7. Notify Node.js via webhook
    """
    db = get_session()
    lead = None

    try:
        logger.info(
            f"Starting website generation for lead {lead_id}",
            extra={"lead_id": lead_id, "execution_id": execution_id},
        )

        # Notify: started
        _notify_node("website:started", {
            "executionId": execution_id,
            "status": "running",
            "progress": 75,
            "step": "website_generation",
        })

        # 1. Load lead and dossier
        lead = db.query(Lead).filter(Lead.id == lead_id).first()
        dossier = db.query(Dossier).filter(Dossier.leadId == lead_id).first()

        if not lead:
            raise ValueError(f"Lead {lead_id} not found")

        if not dossier:
            raise ValueError(
                f"Dossier not found for lead {lead_id}. "
                "Run dossier generation first."
            )

        # 2. Prepare lead data for prompt
        lead_data = {
            "name": lead.businessName or lead.name,
            "city": lead.city,
            "category": lead.category,
            "phone": lead.phone or "",
            "email": lead.email or "",
            "address": lead.address or "",
        }

        # 3. Generate website HTML via Claude
        _notify_node("website:progress", {
            "executionId": execution_id,
            "status": "running",
            "progress": 80,
            "step": "generating_html",
        })

        html_content = claude_service.generate_website(
            dossier.content, lead_data
        )

        # 4. Validate HTML
        is_valid, html_errors = validate_website_html(html_content)
        if not is_valid:
            logger.warning(
                f"Website HTML validation warnings for {lead_id}: {html_errors}"
            )
            # Continue — imperfect HTML is still usable

        # 5. Save HTML file to storage
        _notify_node("website:progress", {
            "executionId": execution_id,
            "status": "running",
            "progress": 90,
            "step": "saving_files",
        })

        html_path = _save_html_file(lead_id, html_content)

        # 6. Create Material record
        material_id = str(uuid4())
        material = Material(
            id=material_id,
            leadId=lead_id,
            type=MaterialType.WEBSITE,
            htmlContent=html_content,
            htmlPath=html_path,
            generatedBy="PYTHON_WORKER",
        )

        db.add(material)
        lead.status = LeadStatus.MATERIALS_READY
        db.commit()

        logger.info(
            f"Website generated successfully for lead {lead_id}",
            extra={
                "lead_id": lead_id,
                "material_id": material_id,
                "html_length": len(html_content),
                "html_path": html_path,
            },
        )

        # 7. Notify Node.js: complete
        _notify_node("website:completed", {
            "executionId": execution_id,
            "status": "completed",
            "progress": 100,
            "result": {
                "lead_id": lead_id,
                "material_id": material_id,
                "html_path": html_path,
            },
        })

        return {
            "success": True,
            "lead_id": lead_id,
            "material_id": material_id,
            "html_path": html_path,
        }

    except Exception as e:
        error_msg = str(e)
        logger.error(
            f"Website generation failed for lead {lead_id}: {error_msg}",
            extra={"lead_id": lead_id, "execution_id": execution_id},
        )

        # Update lead status
        if lead:
            lead.status = LeadStatus.FAILED
            db.commit()

        # Notify failure
        _notify_node("website:failed", {
            "executionId": execution_id,
            "status": "failed",
            "error": error_msg,
        })

        # Retry with exponential backoff
        raise self.retry(exc=e)

    finally:
        db.close()
