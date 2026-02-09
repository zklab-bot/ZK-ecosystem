from celery import Celery
from celery.signals import task_prerun, task_postrun, task_failure
from src.config import settings
import logging

logger = logging.getLogger(__name__)

celery_app = Celery(
    "zk-ai-workers",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
)

celery_app.conf.update(
    # Serialization
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    # Timezone
    timezone="UTC",
    enable_utc=True,
    # Tracking
    task_track_started=True,
    task_acks_late=True,
    # Retry policy
    task_default_retry_delay=60,
    task_max_retry_delay=3600,
    # Worker
    worker_prefetch_multiplier=1,
    worker_max_tasks_per_child=100,
    worker_concurrency=4,
    # Result
    result_expires=86400,  # 24 hours
    # Routes - separate queues for different task types
    task_routes={
        "generate-dossier": {"queue": "ai-dossier"},
        "generate-website": {"queue": "ai-website"},
    },
)

# Auto-discover tasks in src.workers
celery_app.autodiscover_tasks(["src.workers"])


@task_prerun.connect
def task_prerun_handler(sender=None, task_id=None, task=None, args=None, **kwargs):
    logger.info(
        f"Task starting: {task.name} [{task_id}]",
        extra={"task_id": task_id, "task_name": task.name},
    )


@task_postrun.connect
def task_postrun_handler(
    sender=None, task_id=None, task=None, retval=None, state=None, **kwargs
):
    logger.info(
        f"Task finished: {task.name} [{task_id}] state={state}",
        extra={"task_id": task_id, "task_name": task.name, "state": state},
    )


@task_failure.connect
def task_failure_handler(
    sender=None, task_id=None, exception=None, traceback=None, **kwargs
):
    logger.error(
        f"Task failed: {sender.name} [{task_id}] error={exception}",
        extra={"task_id": task_id, "error": str(exception)},
    )
