"""
Patient service — CRUD operations.
"""

from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.patient import Patient
from app.schemas.patient import PatientCreate, PatientUpdate
from app.utils.logger import get_logger

logger = get_logger(__name__)


def create_patient(db: Session, data: PatientCreate) -> Patient:
    """Create a new patient record."""
    patient = Patient(**data.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    logger.info("Created patient: id=%d, name='%s'", patient.id, patient.name)
    return patient


def get_patient(db: Session, patient_id: int) -> Optional[Patient]:
    """Get a patient by ID."""
    return db.query(Patient).filter(Patient.id == patient_id).first()


def get_all_patients(db: Session, skip: int = 0, limit: int = 100) -> List[Patient]:
    """Get all patients with pagination."""
    return db.query(Patient).offset(skip).limit(limit).all()


def update_patient(db: Session, patient_id: int, data: PatientUpdate) -> Optional[Patient]:
    """Update a patient record."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        return None

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(patient, field, value)

    db.commit()
    db.refresh(patient)
    logger.info("Updated patient: id=%d", patient.id)
    return patient


def delete_patient(db: Session, patient_id: int) -> bool:
    """Delete a patient record."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        return False

    db.delete(patient)
    db.commit()
    logger.info("Deleted patient: id=%d", patient_id)
    return True
