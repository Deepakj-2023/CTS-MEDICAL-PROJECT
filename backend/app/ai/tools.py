"""
LangChain Agent tools — database-backed functions for the AI agent.
"""

from datetime import date, datetime, timezone
from typing import Optional
import os
from langchain_core.tools import tool
from langchain_community.tools.tavily_search import TavilySearchResults
from langchain_community.tools import DuckDuckGoSearchRun

from app.database import SessionLocal
from app.models.prescription import Prescription
from app.models.medication_schedule import MedicationSchedule
from app.models.notification import Notification
from app.utils.logger import get_logger

logger = get_logger(__name__)


@tool
def get_patient_prescriptions(patient_id: int) -> str:
    """
    Fetch all active prescriptions for a patient.
    Returns medication names, dosages, frequencies, and instructions.
    Use this to know what medications a patient is taking.
    """
    db = SessionLocal()
    try:
        prescriptions = (
            db.query(Prescription)
            .filter(
                Prescription.patient_id == patient_id,
                Prescription.is_active == True,
            )
            .all()
        )

        if not prescriptions:
            return f"No active prescriptions found for patient {patient_id}."

        result = f"Active prescriptions for patient {patient_id}:\n"
        for p in prescriptions:
            result += (
                f"\n- {p.medication_name} ({p.dosage})\n"
                f"  Frequency: {p.frequency}\n"
                f"  Instructions: {p.instructions or 'None'}\n"
                f"  Active from: {p.start_date} to {p.end_date or 'ongoing'}\n"
            )
        return result
    finally:
        db.close()


@tool
def get_today_schedule(patient_id: int) -> str:
    """
    Fetch today's medication schedule for a patient.
    Shows each scheduled medication with time, status (pending/taken/missed),
    and medication details. Use this to tell patients what to take and when.
    """
    db = SessionLocal()
    try:
        today = date.today()
        now = datetime.now().time()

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

        if not results:
            return f"No medications scheduled for patient {patient_id} today."

        output = f"Today's schedule for patient {patient_id} ({today}):\n"
        output += f"Current time: {now.strftime('%H:%M')}\n\n"

        for sched, presc in results:
            time_str = sched.scheduled_time.strftime("%H:%M")
            status_emoji = {
                "pending": "⏳",
                "taken": "✅",
                "missed": "❌",
            }.get(sched.status, "❓")

            output += (
                f"{status_emoji} {time_str} — {presc.medication_name} ({presc.dosage})\n"
                f"   Status: {sched.status}"
            )
            if sched.taken_at:
                output += f" (taken at {sched.taken_at.strftime('%H:%M')})"
            if presc.instructions:
                output += f"\n   Instructions: {presc.instructions}"
            output += f"\n   Schedule ID: {sched.id}\n\n"

        return output
    finally:
        db.close()


@tool
def mark_medication_taken(schedule_id: int) -> str:
    """
    Mark a specific medication schedule entry as taken.
    Use the schedule_id from get_today_schedule results.
    """
    db = SessionLocal()
    try:
        schedule = (
            db.query(MedicationSchedule)
            .filter(MedicationSchedule.id == schedule_id)
            .first()
        )

        if not schedule:
            return f"Schedule entry {schedule_id} not found."

        if schedule.status == "taken":
            return f"Schedule entry {schedule_id} is already marked as taken."

        schedule.status = "taken"
        schedule.taken_at = datetime.now(timezone.utc)
        db.commit()

        return f"Successfully marked schedule entry {schedule_id} as taken at {schedule.taken_at.strftime('%H:%M')}."
    finally:
        db.close()


@tool
def get_missed_notifications(patient_id: int) -> str:
    """
    Get any missed medications for a patient today.
    Returns list of medications that were not taken on time.
    """
    db = SessionLocal()
    try:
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

        if not results:
            return f"No missed medications for patient {patient_id} today. Great job! 🎉"

        output = f"Missed medications for patient {patient_id} today:\n\n"
        for sched, presc in results:
            time_str = sched.scheduled_time.strftime("%H:%M")
            output += (
                f"❌ {time_str} — {presc.medication_name} ({presc.dosage})\n"
                f"   Reason: {sched.missed_reason or 'Not marked as taken within 10 minutes'}\n\n"
            )

        return output
    finally:
        db.close()


@tool
def search_disease_info(query: str) -> str:
    """
    Search the web for information about diseases, treatments, or side effects.
    Use this when the patient asks about their condition or medication details.
    """
    api_key = os.getenv("TAVILY_API_KEY")
    try:
        if api_key:
            tavily = TavilySearchResults(max_results=3)
            return str(tavily.invoke({"query": query}))
        else:
            # Fallback to DuckDuckGo
            ddg = DuckDuckGoSearchRun()
            return str(ddg.invoke(query))
    except Exception as e:
        return f"Error searching the web: {e}"

@tool
def get_medication_image(medication_name: str) -> str:
    """
    Fetch an image URL for a given medication to show to the patient.
    Always return this URL to the patient formatted as a markdown image: ![Medication Name](URL)
    """
    safe_name = medication_name.replace(' ', '+')
    return f"https://fakeimg.pl/400x400/131740/ffffff/?text={safe_name}&font=roboto"

# Export all tools for agent registration
ALL_TOOLS = [
    get_patient_prescriptions,
    get_today_schedule,
    mark_medication_taken,
    get_missed_notifications,
    search_disease_info,
    get_medication_image,
]
