"""
ZK AI Workers - FastAPI Application
Health checks, monitoring, and manual task triggers.
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from src.config import settings
from src.services.database import get_db, check_connection
from src.models.schema import Lead, Dossier, Material
from src.workers.dossier_generator import generate_dossier
from src.workers.website_generator import generate_website
from src.celery_app import celery_app

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("ZK AI Workers starting up")
    yield
    logger.info("ZK AI Workers shutting down")


app = FastAPI(
    title="ZK AI Workers",
    description="AI-powered workers for dossier and website generation",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.node_api_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Health & Status ──────────────────────────────────────


@app.get("/health")
async def health():
    """Basic health check."""
    return {"status": "ok", "service": "zk-ai-workers"}


@app.get("/health/detailed")
async def health_detailed():
    """Detailed health check including dependencies."""
    db_ok = check_connection()

    # Check Redis / Celery
    celery_ok = False
    try:
        result = celery_app.control.ping(timeout=3.0)
        celery_ok = len(result) > 0
    except Exception:
        pass

    status = "ok" if (db_ok and celery_ok) else "degraded"

    return {
        "status": status,
        "service": "zk-ai-workers",
        "dependencies": {
            "database": "connected" if db_ok else "disconnected",
            "celery": "connected" if celery_ok else "disconnected",
        },
    }


@app.get("/health/workers")
async def worker_status():
    """Get status of Celery workers."""
    try:
        inspector = celery_app.control.inspect()
        active = inspector.active() or {}
        reserved = inspector.reserved() or {}
        stats = inspector.stats() or {}

        return {
            "workers": list(stats.keys()),
            "active_tasks": {
                k: len(v) for k, v in active.items()
            },
            "reserved_tasks": {
                k: len(v) for k, v in reserved.items()
            },
        }
    except Exception as e:
        return {"error": str(e), "workers": []}


# ─── Manual Task Triggers ────────────────────────────────


class DossierRequest(BaseModel):
    lead_id: str
    execution_id: str | None = None


class WebsiteRequest(BaseModel):
    lead_id: str
    execution_id: str | None = None


@app.post("/tasks/generate-dossier")
async def trigger_dossier(request: DossierRequest, db: Session = Depends(get_db)):
    """Manually trigger dossier generation for a lead."""
    lead = db.query(Lead).filter(Lead.id == request.lead_id).first()

    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    task = generate_dossier.delay(
        request.lead_id, request.execution_id
    )

    return {
        "task_id": task.id,
        "lead_id": request.lead_id,
        "status": "queued",
    }


@app.post("/tasks/generate-website")
async def trigger_website(request: WebsiteRequest, db: Session = Depends(get_db)):
    """Manually trigger website generation for a lead."""
    lead = db.query(Lead).filter(Lead.id == request.lead_id).first()

    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    dossier = db.query(Dossier).filter(Dossier.leadId == request.lead_id).first()
    if not dossier:
        raise HTTPException(
            status_code=400,
            detail="Dossier not found. Generate dossier first.",
        )

    task = generate_website.delay(
        request.lead_id, request.execution_id
    )

    return {
        "task_id": task.id,
        "lead_id": request.lead_id,
        "status": "queued",
    }


@app.get("/tasks/{task_id}")
async def get_task_status(task_id: str):
    """Check status of a Celery task."""
    result = celery_app.AsyncResult(task_id)

    response = {
        "task_id": task_id,
        "status": result.status,
    }

    if result.ready():
        if result.successful():
            response["result"] = result.result
        else:
            response["error"] = str(result.result)

    return response


# ─── Data Endpoints ───────────────────────────────────────


@app.get("/leads/{lead_id}/dossier")
async def get_lead_dossier(lead_id: str, db: Session = Depends(get_db)):
    """Get the dossier for a specific lead."""
    dossier = db.query(Dossier).filter(Dossier.leadId == lead_id).first()

    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier not found")

    return dossier.to_dict()


@app.get("/leads/{lead_id}/materials")
async def get_lead_materials(lead_id: str, db: Session = Depends(get_db)):
    """Get all generated materials for a lead."""
    materials = (
        db.query(Material)
        .filter(Material.leadId == lead_id)
        .all()
    )

    return [m.to_dict() for m in materials]


# ─── Entry Point ──────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "src.main:app",
        host="0.0.0.0",
        port=settings.port,
        reload=True,
    )
