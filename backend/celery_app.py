from celery import Celery

from app.config import settings

celery_app = Celery(
    "threatpulse",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
)
celery_app.conf.update(
    task_track_started=True,
    result_expires=3600,
    task_default_queue="threatpulse",
    beat_schedule={
        "ingest-mock-feeds-periodic": {
            "task": "threatpulse.ingest_mock_feeds",
            "schedule": 600.0,
        },
    },
)

import worker.tasks  # noqa: E402, F401
