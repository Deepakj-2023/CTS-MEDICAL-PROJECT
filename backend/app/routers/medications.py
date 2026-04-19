"""
Medication schedule API routes.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import datetime

from app.database import get_db
from app.schemas.medication import MarkTakenRequest, MarkTakenResponse
from app.services import medication_service, patient_service

router = APIRouter(prefix="/medications", tags=["Medications"])


@router.get("/today/{patient_id}")
def get_today_schedule(patient_id: int, db: Session = Depends(get_db)):
    """
    Get today's medication schedule for a patient (all statuses: pending/taken/missed).
    Shown in the Schedule tab of the PatientDashboard.
    """
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    schedules = medication_service.get_today_schedule(db, patient_id)
    return {
        "patient_id": patient_id,
        "patient_name": patient.name,
        "date": str(datetime.date.today()),
        "schedules": schedules,
        "total": len(schedules),
    }


@router.post("/mark-taken", response_model=MarkTakenResponse)
def mark_taken(data: MarkTakenRequest, db: Session = Depends(get_db)):
    """
    Mark a medication schedule entry as taken.
    After this, the entry disappears from the Notification tab automatically
    (because the notification query only returns status == 'pending').
    """
    schedule = medication_service.mark_medication_taken(db, data.schedule_id)
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule entry not found")

    return MarkTakenResponse(
        schedule_id=schedule.id,
        status=schedule.status,
        taken_at=schedule.taken_at,
    )


@router.get("/missed/{patient_id}")
def get_missed(patient_id: int, db: Session = Depends(get_db)):
    """Get missed medications for a patient (today only)."""
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    missed = medication_service.get_missed_medications(db, patient_id)
    return {
        "patient_id": patient_id,
        "missed": missed,
        "total": len(missed),
    }


@router.get("/history/{patient_id}")
def get_medication_history(
    patient_id: int,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    """
    Get the full medication history for a patient — all taken + missed records
    from BEFORE today. Used by CaretakerDashboard to display the permanent
    historical record of past medication adherence.
    """
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    history = medication_service.get_medication_history(db, patient_id, limit=limit)
    return {
        "patient_id": patient_id,
        "patient_name": patient.name,
        "history": history,
        "total": len(history),
    }
