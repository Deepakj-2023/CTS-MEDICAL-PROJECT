"""
Prescription service — CRUD + triggers AI schedule generation.
"""

from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.prescription import Prescription
from app.schemas.prescription import PrescriptionCreate
from app.services.schedule_generator import generate_schedule_for_prescription
from app.utils.logger import get_logger

logger = get_logger(__name__)


def create_prescription(db: Session, data: PrescriptionCreate) -> Prescription:
    """
    Create a new prescription and trigger AI-powered schedule generation.
    """
    prescription = Prescription(**data.model_dump())
    db.add(prescription)
    db.commit()
    db.refresh(prescription)
    logger.info(
        "Created prescription: id=%d, medication='%s', frequency='%s'",
        prescription.id, prescription.medication_name, prescription.frequency,
    )

    # ── Trigger AI schedule generation ──
    try:
        generate_schedule_for_prescription(db, prescription)
        logger.info("Schedule generated for prescription id=%d", prescription.id)
    except Exception as e:
        logger.error("Schedule generation failed for prescription id=%d: %s", prescription.id, e)

    return prescription


def get_prescriptions_for_patient(db: Session, patient_id: int) -> List[Prescription]:
    """Get all prescriptions for a patient."""
    return (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient_id)
        .order_by(Prescription.created_at.desc())
        .all()
    )


def get_active_prescriptions(db: Session, patient_id: int) -> List[Prescription]:
    """Get only active prescriptions for a patient."""
    return (
        db.query(Prescription)
        .filter(
            Prescription.patient_id == patient_id,
            Prescription.is_active == True,
        )
        .all()
    )


def get_prescription(db: Session, prescription_id: int) -> Optional[Prescription]:
    """Get a single prescription by ID."""
    return db.query(Prescription).filter(Prescription.id == prescription_id).first()
