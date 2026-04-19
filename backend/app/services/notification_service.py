"""
Notification service — create, read, snooze notifications.
"""

from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta

from app.models.notification import Notification
from app.utils.logger import get_logger

logger = get_logger(__name__)


def create_notification(
    db: Session,
    patient_id: int,
    title: str,
    body: str,
    notif_type: str = "reminder",
    schedule_id: Optional[int] = None,
    sent_at_override: Optional[datetime] = None,
) -> Notification:
    """Create a notification record. If sent_at_override is given, use that as the timestamp."""
    notif = Notification(
        patient_id=patient_id,
        schedule_id=schedule_id,
        title=title,
        body=body,
        type=notif_type,
        status="sent",
        sent_at=sent_at_override or datetime.now(),
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    logger.info("Created notification: id=%d, type=%s, patient_id=%d", notif.id, notif_type, patient_id)
    return notif


def get_notifications_for_patient(
    db: Session,
    patient_id: int,
    limit: int = 50,
) -> List[Notification]:
    """
    Get ALL notifications for a patient, sorted by sent_at descending.
    No time-based filtering — notifications persist permanently.
    """
    return (
        db.query(Notification)
        .filter(Notification.patient_id == patient_id)
        .order_by(Notification.sent_at.desc())
        .limit(limit)
        .all()
    )


def mark_notification_read(db: Session, notification_id: int) -> Optional[Notification]:
    """Mark a notification as read."""
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        return None
    notif.is_read = True
    notif.status = "read"
    db.commit()
    db.refresh(notif)
    return notif


def snooze_notification(db: Session, notification_id: int, snooze_minutes: int = 5) -> Optional[Notification]:
    """Snooze a notification for N minutes."""
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        return None

    notif.status = "snoozed"
    notif.snoozed_until = datetime.now() + timedelta(minutes=snooze_minutes)
    db.commit()
    db.refresh(notif)
    logger.info("Snoozed notification id=%d for %d minutes", notification_id, snooze_minutes)
    return notif
