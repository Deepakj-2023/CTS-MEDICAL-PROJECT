"""
Medication schedule API routes.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.medication import MarkTakenRequest, MarkTakenResponse
from app.services import medication_service, patient_service

router = APIRouter(prefix="/medications", tags=["Medications"])


@router.get("/today/{patient_id}")
def get_today_schedule(patient_id: int, db: Session = Depends(get_db)):
    """Get today's medication schedule for a patient."""
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    schedules = medication_service.get_today_schedule(db, patient_id)
    return {
        "patient_id": patient_id,
        "patient_name": patient.name,
        "date": str(__import__("datetime").date.today()),
        "schedules": schedules,
        "total": len(schedules),
    }


@router.post("/mark-taken", response_model=MarkTakenResponse)
def mark_taken(data: MarkTakenRequest, db: Session = Depends(get_db)):
    """Mark a medication schedule entry as taken."""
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
    """Get missed medications for a patient (today)."""
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    missed = medication_service.get_missed_medications(db, patient_id)
    return {
        "patient_id": patient_id,
        "missed": missed,
        "total": len(missed),
    }
