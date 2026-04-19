"""
Notification API routes.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.notification import NotificationResponse, SnoozeRequest, NotificationSettingsUpdate
from app.services import notification_service, patient_service

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/{patient_id}", response_model=List[NotificationResponse])
def get_notifications(
    patient_id: int,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """Get ALL notifications for a patient (no time-based filtering)."""
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    return notification_service.get_notifications_for_patient(
        db, 
        patient_id, 
        limit=limit,
    )


@router.post("/snooze")
def snooze_notification(data: SnoozeRequest, db: Session = Depends(get_db)):
    """Snooze a notification."""
    notif = notification_service.snooze_notification(db, data.notification_id, data.snooze_minutes)
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"message": f"Notification snoozed for {data.snooze_minutes} minutes", "notification_id": notif.id}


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
