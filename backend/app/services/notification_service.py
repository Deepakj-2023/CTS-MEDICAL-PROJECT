"""
Notification service — today's pending schedules as notifications (patient view),
plus missed/caretaker alert creation for the background worker.
"""

from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta, date

from app.models.notification import Notification
from app.models.medication_schedule import MedicationSchedule
from app.models.prescription import Prescription
from app.utils.logger import get_logger

logger = get_logger(__name__)


# ─────────────────────────────────────────────────────────────
# Patient Notification Tab — Today's PENDING schedules only
# ─────────────────────────────────────────────────────────────

def get_today_pending_as_notifications(db: Session, patient_id: int) -> List[dict]:
    """
    Return today's PENDING medication schedules formatted as notification objects.

    This is the single source of truth for the patient's Notification tab.
    The list auto-shrinks as medications are marked taken or go missed —
    no manual delete needed because we filter status == 'pending'.

    Only schedules for TODAY are returned, so tomorrow's schedule never
    bleeds into today's notification list (fixes the 8-day flood bug).
    """
    today = date.today()

    results = (
        db.query(MedicationSchedule, Prescription)
        .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
        .filter(
            Prescription.patient_id == patient_id,
            MedicationSchedule.scheduled_date == today,
            MedicationSchedule.status == "pending",
        )
        .order_by(MedicationSchedule.scheduled_time.asc())
        .all()
    )

    notifications = []
    for sched, presc in results:
        time_str = sched.scheduled_time.strftime("%I:%M %p")  # e.g. "08:00 AM"
        notifications.append({
            "id": sched.id,                      # schedule id (used for mark-taken)
            "title": f"💊 {presc.medication_name}",
            "body": f"{presc.dosage} — {presc.instructions or presc.frequency}",
            "type": "reminder",
            "status": "pending",
            "scheduled_time": sched.scheduled_time.isoformat(),
            "scheduled_date": sched.scheduled_date.isoformat(),
            "scheduled_time_display": time_str,
            "medication_name": presc.medication_name,
            "dosage": presc.dosage,
            "instructions": presc.instructions or presc.frequency,
        })

    logger.info(
        "Today's pending notifications for patient %d: %d item(s)",
        patient_id, len(notifications),
    )
    return notifications


# ─────────────────────────────────────────────────────────────
# DB Notification rows — used ONLY for missed/caretaker alerts
# (created by the background scheduler when a med is missed)
# ─────────────────────────────────────────────────────────────

def create_notification(
    db: Session,
    patient_id: int,
    title: str,
    body: str,
    notif_type: str = "reminder",
    schedule_id: Optional[int] = None,
    sent_at_override: Optional[datetime] = None,
) -> Notification:
    """Create a notification record (missed_alert or caretaker_alert only)."""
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
    logger.info(
        "Created notification: id=%d, type=%s, patient_id=%d",
        notif.id, notif_type, patient_id,
    )
    return notif


def get_caretaker_alerts(
    db: Session,
    patient_id: int,
    limit: int = 50,
) -> List[Notification]:
    """
    Get caretaker_alert and missed_alert notifications for a patient.
    These are permanent DB rows created when medications are missed.
    Used by CaretakerDashboard to show alert history.
    """
    return (
        db.query(Notification)
        .filter(
            Notification.patient_id == patient_id,
            Notification.type.in_(["missed_alert", "caretaker_alert"]),
        )
        .order_by(Notification.sent_at.desc())
        .limit(limit)
        .all()
    )


def mark_notification_read(db: Session, notification_id: int) -> Optional[Notification]:
    """Mark a DB notification as read."""
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        return None
    notif.is_read = True
    notif.status = "read"
    db.commit()
    db.refresh(notif)
    return notif


def snooze_notification(
    db: Session, notification_id: int, snooze_minutes: int = 5
) -> Optional[Notification]:
    """Snooze a DB notification for N minutes."""
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        return None
    notif.status = "snoozed"
    notif.snoozed_until = datetime.now() + timedelta(minutes=snooze_minutes)
    db.commit()
    db.refresh(notif)
    logger.info("Snoozed notification id=%d for %d minutes", notification_id, snooze_minutes)
    return notif
