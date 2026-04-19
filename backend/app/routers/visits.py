"""
Visit API routes.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.visit import VisitCreate, VisitResponse
from app.services import visit_service, patient_service

router = APIRouter(prefix="/visits", tags=["Visits"])


@router.post("", response_model=VisitResponse, status_code=status.HTTP_201_CREATED)
def create_visit(data: VisitCreate, db: Session = Depends(get_db)):
    """Create a new visit record."""
    # Verify patient exists
    patient = patient_service.get_patient(db, data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return visit_service.create_visit(db, data)


@router.get("/{patient_id}", response_model=List[VisitResponse])
def get_visits(patient_id: int, db: Session = Depends(get_db)):
    """Get all visits for a patient."""
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return visit_service.get_visits_for_patient(db, patient_id)
