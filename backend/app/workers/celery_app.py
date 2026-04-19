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
    timezone="Asia/Kolkata",
    enable_utc=False,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)

# Celery Beat schedule — only missed medication detection
# Reminder notifications are created at prescription time in schedule_generator.py
celery_app.conf.beat_schedule = {
    "check-missed-medications": {
        "task": "app.workers.tasks.check_missed_medications",
        "schedule": 60.0,  # every 60 seconds
    },
}
