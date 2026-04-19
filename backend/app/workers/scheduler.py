"""
Built-in Background Scheduler — runs medication reminders without Celery/Redis.

Uses APScheduler to run inside the FastAPI process.
Checks every 60 seconds for:
  1. Due medications → send notification
  2. Overdue medications (10+ min) → mark missed + alert caretaker
"""

from datetime import datetime, date, time, timedelta, timezone
from apscheduler.schedulers.background import BackgroundScheduler

from app.database import SessionLocal
from app.models.medication_schedule import MedicationSchedule
from app.models.prescription import Prescription
from app.models.patient import Patient
from app.services.notification_service import create_notification
from app.utils.fcm import send_push_notification
from app.utils.logger import get_logger

logger = get_logger(__name__)

scheduler = BackgroundScheduler()


def _check_reminders():
    """Send notifications for medications due NOW."""
    db = SessionLocal()
    try:
        now = datetime.now()
        today = date.today()
        current = now.time()

        # 1-minute window around current time
        window_start = (now - timedelta(seconds=30)).time()
        window_end = (now + timedelta(seconds=30)).time()

        results = (
            db.query(MedicationSchedule, Prescription, Patient)
            .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
            .join(Patient, Prescription.patient_id == Patient.id)
            .filter(
                MedicationSchedule.scheduled_date == today,
                MedicationSchedule.status == "pending",
                MedicationSchedule.scheduled_time >= window_start,
                MedicationSchedule.scheduled_time <= window_end,
            )
            .all()
        )

        for schedule, prescription, patient in results:
            if not patient.notifications_enabled:
                continue

            title = f"Time to take {prescription.medication_name}"
            body = f"{prescription.dosage} - {prescription.instructions or prescription.frequency}"

            # Create notification record in DB
            create_notification(
                db=db,
                patient_id=patient.id,
                title=title,
                body=body,
                notif_type="reminder",
                schedule_id=schedule.id,
            )

            # Send FCM push
            if patient.fcm_token:
                send_push_notification(
                    fcm_token=patient.fcm_token,
                    title=title,
                    body=body,
                    data={
                        "type": "medication_reminder",
                        "schedule_id": str(schedule.id),
                        "patient_id": str(patient.id),
                    },
                )

        if results:
            logger.info("Sent %d medication reminders", len(results))

    except Exception as e:
        logger.error("Reminder check failed: %s", e)
    finally:
        db.close()


def _check_missed():
    """Mark overdue medications as missed and alert caretaker."""
    db = SessionLocal()
    try:
        now = datetime.now()
        today = date.today()
        cutoff = (now - timedelta(minutes=10)).time()

        results = (
            db.query(MedicationSchedule, Prescription, Patient)
            .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
            .join(Patient, Prescription.patient_id == Patient.id)
            .filter(
                MedicationSchedule.scheduled_date == today,
                MedicationSchedule.status == "pending",
                MedicationSchedule.scheduled_time <= cutoff,
            )
            .all()
        )

        for schedule, prescription, patient in results:
            # Mark as missed
            schedule.status = "missed"
            schedule.missed_reason = "Not marked as taken within 10 minutes"
            db.commit()

            # Missed notification for patient
            title = f"Missed: {prescription.medication_name}"
            body = f"You missed {prescription.dosage} scheduled at {schedule.scheduled_time.strftime('%H:%M')}"

            create_notification(
                db=db,
                patient_id=patient.id,
                title=title,
                body=body,
                notif_type="missed_alert",
                schedule_id=schedule.id,
            )

            if patient.fcm_token and patient.notifications_enabled:
                send_push_notification(
                    fcm_token=patient.fcm_token,
                    title=title,
                    body=body,
                    data={"type": "missed_alert", "schedule_id": str(schedule.id)},
                )

            # Caretaker alert
            if patient.caretaker_phone:
                ct_title = f"{patient.name} missed medication"
                ct_body = (
                    f"{patient.name} missed {prescription.medication_name} "
                    f"({prescription.dosage}) at {schedule.scheduled_time.strftime('%H:%M')}"
                )
                create_notification(
                    db=db,
                    patient_id=patient.id,
                    title=ct_title,
                    body=ct_body,
                    notif_type="caretaker_alert",
                    schedule_id=schedule.id,
                )
                logger.info("Caretaker alert: patient %d missed %s", patient.id, prescription.medication_name)

        if results:
            logger.info("Marked %d medications as missed", len(results))

    except Exception as e:
        logger.error("Missed check failed: %s", e)
    finally:
        db.close()


def start_scheduler():
    """Start the background scheduler with reminder jobs."""
    scheduler.add_job(_check_reminders, "interval", seconds=60, id="check_reminders", replace_existing=True)
    scheduler.add_job(_check_missed, "interval", seconds=60, id="check_missed", replace_existing=True)
    scheduler.start()
    logger.info("Background scheduler started - checking reminders every 60 seconds")


def stop_scheduler():
    """Shutdown the scheduler."""
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Background scheduler stopped")
