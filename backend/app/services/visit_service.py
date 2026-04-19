"""
Visit service — CRUD operations.
"""

from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone
from app.models.visit import Visit
from app.schemas.visit import VisitCreate
from app.utils.logger import get_logger

logger = get_logger(__name__)


def create_visit(db: Session, data: VisitCreate) -> Visit:
    """Create a new visit record."""
    visit_data = data.model_dump()
    if not visit_data.get("visit_date"):
        visit_data["visit_date"] = datetime.now(timezone.utc)

    visit = Visit(**visit_data)
    db.add(visit)
    db.commit()
    db.refresh(visit)
    logger.info("Created visit: id=%d, patient_id=%d", visit.id, visit.patient_id)
    return visit


def get_visits_for_patient(db: Session, patient_id: int) -> List[Visit]:
    """Get all visits for a patient."""
    return (
        db.query(Visit)
        .filter(Visit.patient_id == patient_id)
        .order_by(Visit.visit_date.desc())
        .all()
    )


def get_visit(db: Session, visit_id: int) -> Optional[Visit]:
    """Get a single visit by ID."""
    return db.query(Visit).filter(Visit.id == visit_id).first()
