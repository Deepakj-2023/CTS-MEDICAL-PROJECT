"""
Medication service — today's schedule, mark taken, history, missed detection.
"""

from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from datetime import date, datetime, timezone, timedelta

from app.models.medication_schedule import MedicationSchedule
from app.models.prescription import Prescription
from app.utils.logger import get_logger

logger = get_logger(__name__)


def get_today_schedule(db: Session, patient_id: int) -> List[dict]:
    """Get today's medication schedule for a patient with medication details."""
    today = date.today()

    results = (
        db.query(MedicationSchedule, Prescription)
        .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
        .filter(
            Prescription.patient_id == patient_id,
            MedicationSchedule.scheduled_date == today,
        )
        .order_by(MedicationSchedule.scheduled_time.asc())
        .all()
    )

    schedules = []
    for sched, presc in results:
        schedules.append({
            "id": sched.id,
            "prescription_id": sched.prescription_id,
            "scheduled_time": sched.scheduled_time.isoformat(),
            "scheduled_date": sched.scheduled_date.isoformat(),
            "type": sched.type,
            "status": sched.status,
            "taken_at": sched.taken_at.isoformat() if sched.taken_at else None,
            "missed_reason": sched.missed_reason,
            "medication_name": presc.medication_name,
            "dosage": presc.dosage,
            "instructions": presc.instructions,
        })

    return schedules


def mark_medication_taken(db: Session, schedule_id: int) -> Optional[MedicationSchedule]:
    """Mark a medication schedule entry as taken."""
    schedule = db.query(MedicationSchedule).filter(MedicationSchedule.id == schedule_id).first()
    if not schedule:
        return None

    schedule.status = "taken"
    schedule.taken_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(schedule)
    logger.info("Medication marked as taken: schedule_id=%d", schedule_id)
    return schedule


def get_pending_schedules_at_time(
    db: Session, target_time_min: datetime, target_time_max: datetime
) -> List:
    """Get all pending schedules within a time window (for the reminder worker)."""
    today = date.today()

    results = (
        db.query(MedicationSchedule, Prescription)
        .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
        .filter(
            MedicationSchedule.scheduled_date == today,
            MedicationSchedule.status == "pending",
            MedicationSchedule.scheduled_time >= target_time_min.time(),
            MedicationSchedule.scheduled_time <= target_time_max.time(),
        )
        .all()
    )
    return results


def get_overdue_schedules(db: Session, minutes_overdue: int = 10) -> List:
    """
    Find schedules that are overdue (past scheduled_time + N minutes and still pending).
    Used by the background worker to mark missed medications.
    """
    today = date.today()
    now = datetime.now(timezone.utc)
    cutoff_time = (now - timedelta(minutes=minutes_overdue)).time()

    results = (
        db.query(MedicationSchedule, Prescription)
        .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
        .filter(
            MedicationSchedule.scheduled_date == today,
            MedicationSchedule.status == "pending",
            MedicationSchedule.scheduled_time <= cutoff_time,
        )
        .all()
    )
    return results


def get_missed_medications(db: Session, patient_id: int) -> List[dict]:
    """Get all missed medications for a patient (today only)."""
    today = date.today()

    results = (
        db.query(MedicationSchedule, Prescription)
        .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
        .filter(
            Prescription.patient_id == patient_id,
            MedicationSchedule.scheduled_date == today,
            MedicationSchedule.status == "missed",
        )
        .order_by(MedicationSchedule.scheduled_time.asc())
        .all()
    )

    missed = []
    for sched, presc in results:
        missed.append({
            "id": sched.id,
            "prescription_id": sched.prescription_id,
            "scheduled_time": sched.scheduled_time.isoformat(),
            "scheduled_date": sched.scheduled_date.isoformat(),
            "type": sched.type,
            "status": sched.status,
            "missed_reason": sched.missed_reason,
            "medication_name": presc.medication_name,
            "dosage": presc.dosage,
        })

    return missed


def get_medication_history(db: Session, patient_id: int, limit: int = 100) -> List[dict]:
    """
    Get all past medication schedule records (before today) for a patient.

    Returns missed + taken entries from previous days.
    This is the permanent historical record shown in the CaretakerDashboard.
    Today's records are NOT included here — they appear in get_today_schedule().
    """
    today = date.today()

    results = (
        db.query(MedicationSchedule, Prescription)
        .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
        .filter(
            Prescription.patient_id == patient_id,
            MedicationSchedule.scheduled_date < today,         # strictly before today
            MedicationSchedule.status.in_(["taken", "missed"]),
        )
        .order_by(
            MedicationSchedule.scheduled_date.desc(),
            MedicationSchedule.scheduled_time.asc(),
        )
        .limit(limit)
        .all()
    )

    history = []
    for sched, presc in results:
        history.append({
            "id": sched.id,
            "prescription_id": sched.prescription_id,
            "scheduled_time": sched.scheduled_time.isoformat(),
            "scheduled_date": sched.scheduled_date.isoformat(),
            "type": sched.type,
            "status": sched.status,                             # "taken" or "missed"
            "taken_at": sched.taken_at.isoformat() if sched.taken_at else None,
            "missed_reason": sched.missed_reason,
            "medication_name": presc.medication_name,
            "dosage": presc.dosage,
            "instructions": presc.instructions,
        })

    logger.info(
        "History for patient %d: %d record(s) before %s",
        patient_id, len(history), today,
    )
    return history
