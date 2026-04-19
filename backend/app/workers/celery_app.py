"""
Celery application configuration.
"""

from celery import Celery
from celery.schedules import crontab
from app.config import settings

celery_app = Celery(
    "hms_workers",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.tasks"],
)

# Celery configuration
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)

# Celery Beat schedule — periodic tasks
celery_app.conf.beat_schedule = {
    "check-medication-reminders": {
        "task": "app.workers.tasks.check_medication_reminders",
        "schedule": 60.0,  # every 60 seconds
    },
    "check-missed-medications": {
        "task": "app.workers.tasks.check_missed_medications",
        "schedule": 60.0,  # every 60 seconds
    },
}
