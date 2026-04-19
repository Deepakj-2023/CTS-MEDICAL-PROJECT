"""
Notification API routes.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.notification import SnoozeRequest, NotificationSettingsUpdate
from app.services import notification_service, patient_service

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/{patient_id}")
def get_notifications(
    patient_id: int,
    db: Session = Depends(get_db),
):
    """
    Get today's PENDING medication schedules as notification objects.

    - Only today's schedules are returned (no future days, no 8-day flood).
    - Only PENDING status items are returned (taken/missed ones disappear automatically).
    - This is the source of truth for the patient Notification tab.
    """
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    return notification_service.get_today_pending_as_notifications(db, patient_id)


@router.get("/{patient_id}/alerts")
def get_caretaker_alerts(
    patient_id: int,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """
    Get missed_alert and caretaker_alert notification records for a patient.
    Used by the CaretakerDashboard to show permanent alert history.
    """
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    alerts = notification_service.get_caretaker_alerts(db, patient_id, limit=limit)
    return [
        {
            "id": a.id,
            "title": a.title,
            "body": a.body,
            "type": a.type,
            "status": a.status,
            "sent_at": a.sent_at.isoformat() if a.sent_at else None,
            "is_read": a.is_read,
        }
        for a in alerts
    ]


@router.post("/snooze")
def snooze_notification(data: SnoozeRequest, db: Session = Depends(get_db)):
    """Snooze a notification."""
    notif = notification_service.snooze_notification(db, data.notification_id, data.snooze_minutes)
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {
        "message": f"Notification snoozed for {data.snooze_minutes} minutes",
        "notification_id": notif.id,
    }


@router.put("/settings/{patient_id}")
def update_notification_settings(
    patient_id: int,
    data: NotificationSettingsUpdate,
    db: Session = Depends(get_db),
):
    """Enable or disable notifications for a patient."""
    from app.schemas.patient import PatientUpdate
    patient = patient_service.update_patient(
        db, patient_id,
        PatientUpdate(notifications_enabled=data.notifications_enabled),
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {
        "patient_id": patient_id,
        "notifications_enabled": patient.notifications_enabled,
    }
