import logging
from uuid import uuid4

import httpx

from src.celery_app import celery_app
from src.config import settings
from src.services.database import get_session
from src.models.schema import Lead, Dossier, LeadStatus
from src.services.claude_service import claude_service
from src.services.gemini_service import gemini_service
from src.utils.validators import validate_dossier_output, validate_lead_data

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


@celery_app.task(
    name="generate-dossier",
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    acks_late=True,
)
def generate_dossier(self, lead_id: str, execution_id: str = None):
    """
    Generate a business dossier for a lead using AI.

    Pipeline:
    1. Load lead from database
    2. Validate lead data
    3. Generate dossier via Claude (fallback: Gemini)
    4. Validate dossier output
    5. Save to database
    6. Chain to website generation
    7. Notify Node.js via webhook
    """
    db = get_session()
    lead = None

    try:
        logger.info(
            f"Starting dossier generation for lead {lead_id}",
            extra={"lead_id": lead_id, "execution_id": execution_id},
        )

        # Notify: started
        _notify_node("dossier:started", {
            "executionId": execution_id,
            "status": "running",
            "progress": 10,
            "step": "dossier_generation",
        })

        # 1. Load lead
        lead = db.query(Lead).filter(Lead.id == lead_id).first()

        if not lead:
            raise ValueError(f"Lead {lead_id} not found in database")

        # 2. Prepare & validate lead data
        lead_data = {
            "name": lead.name,
            "businessName": lead.businessName,
            "city": lead.city,
            "category": lead.category,
            "rating": lead.rating,
            "reviewCount": lead.reviewCount,
            "website": lead.website,
            "address": lead.address,
            "phone": lead.phone,
            "email": lead.email,
        }

        is_valid, errors = validate_lead_data(lead_data)
        if not is_valid:
            raise ValueError(f"Invalid lead data: {', '.join(errors)}")

        # 3. Generate dossier via Claude (fallback to Gemini)
        _notify_node("dossier:progress", {
            "executionId": execution_id,
            "status": "running",
            "progress": 30,
            "step": "calling_ai",
        })

        dossier_content = None
        generated_by = "CLAUDE"

        try:
            dossier_content = claude_service.generate_dossier(lead_data)
        except Exception as claude_error:
            logger.warning(
                f"Claude failed, falling back to Gemini: {claude_error}"
            )
            try:
                dossier_content = gemini_service.generate_dossier(lead_data)
                generated_by = "GEMINI"
            except Exception as gemini_error:
                logger.error(
                    f"Both AI services failed. Claude: {claude_error}, Gemini: {gemini_error}"
                )
                raise claude_error

        # 4. Validate dossier output
        is_valid, validation_errors = validate_dossier_output(dossier_content)
        if not is_valid:
            logger.warning(
                f"Dossier validation warnings: {validation_errors}"
            )
            # Continue anyway — partial dossiers are still useful

        # 5. Save dossier to database
        _notify_node("dossier:progress", {
            "executionId": execution_id,
            "status": "running",
            "progress": 60,
            "step": "saving_dossier",
        })

        dossier = Dossier(
            id=str(uuid4()),
            leadId=lead_id,
            content=dossier_content,
            summary=dossier_content.get("summary", ""),
            services=dossier_content.get("services", []),
            differentiators=dossier_content.get("differentiators", []),
            brandTone=dossier_content.get("brandTone"),
            faq=dossier_content.get("faq"),
            seoKeywords=dossier_content.get("seoKeywords", []),
            marketScore=dossier_content.get("marketScore"),
            generatedBy=generated_by,
        )

        db.add(dossier)
        lead.status = LeadStatus.DOSSIER_GENERATED
        db.commit()

        logger.info(
            f"Dossier generated successfully for lead {lead_id}",
            extra={
                "lead_id": lead_id,
                "generated_by": generated_by,
                "market_score": dossier_content.get("marketScore"),
            },
        )

        # 6. Notify progress
        _notify_node("dossier:completed", {
            "executionId": execution_id,
            "status": "running",
            "progress": 70,
            "step": "dossier_complete",
        })

        # 7. Chain to website generation
        from src.workers.website_generator import generate_website

        generate_website.delay(lead_id, execution_id)

        return {
            "success": True,
            "lead_id": lead_id,
            "dossier_id": dossier.id,
            "generated_by": generated_by,
            "market_score": dossier_content.get("marketScore"),
        }

    except Exception as e:
        error_msg = str(e)
        logger.error(
            f"Dossier generation failed for lead {lead_id}: {error_msg}",
            extra={"lead_id": lead_id, "execution_id": execution_id},
        )

        # Update lead status
        if lead:
            lead.status = LeadStatus.FAILED
            db.commit()

        # Notify failure
        _notify_node("dossier:failed", {
            "executionId": execution_id,
            "status": "failed",
            "error": error_msg,
        })

        # Retry with exponential backoff
        raise self.retry(exc=e)

    finally:
        db.close()
