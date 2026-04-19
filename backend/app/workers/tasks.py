"""
Celery background tasks — medication reminders and missed detection.
"""

from datetime import datetime, timezone, timedelta, date

from app.workers.celery_app import celery_app
from app.database import SessionLocal
from app.models.medication_schedule import MedicationSchedule
from app.models.prescription import Prescription
from app.models.patient import Patient
from app.services.notification_service import create_notification
from app.utils.fcm import send_push_notification
from app.utils.logger import get_logger

logger = get_logger(__name__)


@celery_app.task(name="app.workers.tasks.check_medication_reminders")
def check_medication_reminders():
    """
    Runs every minute. Checks for medication schedules due NOW
    and sends push notifications + creates notification records.
    """
    db = SessionLocal()
    try:
        # Use LOCAL time (not UTC) because schedules are stored in local time
        now = datetime.now()
        today = date.today()
        current_time = now.time()

        # Find pending schedules within a 1-minute window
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

            # Skip if notification already exists for this schedule (created at prescription time)
            from app.models.notification import Notification as NotifModel
            existing = db.query(NotifModel).filter(
                NotifModel.schedule_id == schedule.id,
                NotifModel.type == "reminder",
            ).first()
            if existing:
                continue

            title = f"Time to take {prescription.medication_name}"
            body = f"{prescription.dosage} - {prescription.instructions or prescription.frequency}"

            # Create notification record
            create_notification(
                db=db,
                patient_id=patient.id,
                title=title,
                body=body,
                notif_type="reminder",
                schedule_id=schedule.id,
            )

            # Send FCM push notification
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
            logger.info("📬 Sent %d medication reminders", len(results))

    except Exception as e:
        logger.error("❌ Reminder check failed: %s", e)
    finally:
        db.close()


@celery_app.task(name="app.workers.tasks.check_missed_medications")
def check_missed_medications():
    """
    Runs every minute. Checks for overdue medications (pending > 10 min past scheduled time).
    Marks them as missed and notifies the caretaker.
    """
    db = SessionLocal()
    try:
        # Use LOCAL time (not UTC) because schedules are stored in local time
        now = datetime.now()
        today = date.today()
        cutoff_time = (now - timedelta(minutes=10)).time()

        results = (
            db.query(MedicationSchedule, Prescription, Patient)
            .join(Prescription, MedicationSchedule.prescription_id == Prescription.id)
            .join(Patient, Prescription.patient_id == Patient.id)
            .filter(
                MedicationSchedule.scheduled_date == today,
                MedicationSchedule.status == "pending",
                MedicationSchedule.scheduled_time <= cutoff_time,
            )
            .all()
        )

        for schedule, prescription, patient in results:
            # Mark as missed
            schedule.status = "missed"
            schedule.missed_reason = "Not marked as taken within 10 minutes"
            db.commit()

            # Create missed notification for patient
            title = f"❌ Missed: {prescription.medication_name}"
            body = f"You missed {prescription.dosage} scheduled at {schedule.scheduled_time.strftime('%H:%M')}"

            create_notification(
                db=db,
                patient_id=patient.id,
                title=title,
                body=body,
                notif_type="missed_alert",
                schedule_id=schedule.id,
            )

            # Send push to patient
            if patient.fcm_token and patient.notifications_enabled:
                send_push_notification(
                    fcm_token=patient.fcm_token,
                    title=title,
                    body=body,
                    data={
                        "type": "missed_alert",
                        "schedule_id": str(schedule.id),
                    },
                )

            # Notify caretaker if configured
            if patient.caretaker_phone:
                caretaker_title = f"⚠️ {patient.name} missed medication"
                caretaker_body = (
                    f"{patient.name} missed {prescription.medication_name} ({prescription.dosage}) "
                    f"scheduled at {schedule.scheduled_time.strftime('%H:%M')}"
                )

                create_notification(
                    db=db,
                    patient_id=patient.id,
                    title=caretaker_title,
                    body=caretaker_body,
                    notif_type="caretaker_alert",
                    schedule_id=schedule.id,
                )

                logger.info(
                    "📱 Caretaker alert sent for patient %d — missed %s",
                    patient.id, prescription.medication_name,
                )

        if results:
            logger.info("❌ Marked %d medications as missed", len(results))

    except Exception as e:
        logger.error("❌ Missed check failed: %s", e)
    finally:
        db.close()
