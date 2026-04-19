"""
Prescription API routes.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.prescription import PrescriptionCreate, PrescriptionResponse
from app.services import prescription_service, patient_service

router = APIRouter(prefix="/prescriptions", tags=["Prescriptions"])


@router.post("", response_model=PrescriptionResponse, status_code=status.HTTP_201_CREATED)
def create_prescription(data: PrescriptionCreate, db: Session = Depends(get_db)):
    """
    Create a new prescription.

    Automatically triggers AI-powered schedule generation.
    """
    patient = patient_service.get_patient(db, data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return prescription_service.create_prescription(db, data)


@router.get("/{patient_id}", response_model=List[PrescriptionResponse])
def get_prescriptions(patient_id: int, db: Session = Depends(get_db)):
    """Get all prescriptions for a patient."""
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return prescription_service.get_prescriptions_for_patient(db, patient_id)
