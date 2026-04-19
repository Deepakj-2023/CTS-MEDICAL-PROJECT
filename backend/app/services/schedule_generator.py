"""
Schedule Generator — Uses ChatGroq (LangChain) to intelligently generate
medication schedules from prescription frequency text.
"""

import json
import re
from datetime import date, time, datetime, timedelta, timezone
from typing import List, Dict
from sqlalchemy.orm import Session

from app.models.prescription import Prescription
from app.models.medication_schedule import MedicationSchedule
from app.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)


def _classify_type(medication_name: str, instructions: str) -> str:
    """Classify the schedule type based on medication/instructions."""
    text = f"{medication_name} {instructions}".lower()
    if any(w in text for w in ["water", "hydrat", "fluid", "drink water"]):
        return "water"
    if any(w in text for w in ["exercise", "walk", "yoga", "physio"]):
        return "other"
    return "medicine"


def _parse_times_from_llm(response_text: str) -> List[str]:
    """Extract HH:MM times from the LLM response."""
    # Match patterns like 08:00, 14:30, etc.
    times = re.findall(r"\b([01]?\d|2[0-3]):([0-5]\d)\b", response_text)
    return [f"{h.zfill(2)}:{m}" for h, m in times]


def _generate_times_with_llm(frequency: str, instructions: str) -> List[str]:
    """
    Generate schedule times from prescription text.
    
    Priority:
    1. Extract explicit times from the frequency/instructions text (e.g., "12:25 PM, 12:30 PM")
    2. Use LLM to interpret vague frequency (e.g., "3 times daily")
    3. Fall back to rule-based generation
    """
    combined_text = f"{frequency} {instructions or ''}"
    
    # ── Step 1: Try to extract EXPLICIT times from the input ──
    explicit_times = _extract_explicit_times(combined_text)
    if explicit_times:
        logger.info("Extracted explicit times from input: %s", explicit_times)
        return explicit_times

    # ── Step 2: Use LLM for vague frequency ──
    try:
        from langchain_groq import ChatGroq
        from langchain_core.messages import SystemMessage, HumanMessage

        if not settings.GROQ_API_KEY:
            raise ValueError("GROQ_API_KEY not configured")

        llm = ChatGroq(
            api_key=settings.GROQ_API_KEY,
            model_name="llama-3.3-70b-versatile",
            temperature=0,
        )

        system_prompt = (
            "You are a medical scheduling assistant. Given a medication frequency and instructions, "
            "generate the schedule times in 24-hour HH:MM format.\n\n"
            "CRITICAL RULES:\n"
            "1. If the user specifies EXACT times (e.g., '12:25 PM, 12:30 PM, 12:35 PM'), "
            "you MUST use those EXACT times. Convert them to 24-hour format.\n"
            "2. If NO specific times are given and only a frequency like '3 times daily', "
            "distribute evenly across waking hours (07:00 to 22:00).\n"
            "3. Return ONLY a JSON array of times. No other text.\n"
            "Example: [\"12:25\", \"12:30\", \"12:35\"]"
        )

        user_prompt = (
            f"Frequency: {frequency}\n"
            f"Instructions: {instructions or 'None'}\n"
            f"Generate the schedule times."
        )

        response = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ])

        raw = response.content.strip()
        logger.info("LLM schedule response: %s", raw)

        # Try to parse as JSON first
        try:
            times = json.loads(raw)
            if isinstance(times, list) and all(isinstance(t, str) for t in times):
                return times
        except json.JSONDecodeError:
            pass

        # Fallback: extract times via regex
        parsed = _parse_times_from_llm(raw)
        if parsed:
            return parsed

        raise ValueError("Could not parse times from LLM response")

    except Exception as e:
        logger.warning("LLM schedule generation failed (%s) — using rule-based fallback.", e)
        return _generate_times_rule_based(frequency)


def _extract_explicit_times(text: str) -> List[str]:
    """
    Extract explicit times like '12:25 PM', '2:30pm', '14:00' from user text.
    Returns list of 24-hour HH:MM strings, or empty list if none found.
    """
    # Match patterns: 12:25 PM, 12:25PM, 12:25 pm, 2:30pm, 14:00
    pattern = r'(\d{1,2})\s*[:\.]\s*(\d{2})\s*(am|pm|AM|PM)?'
    matches = re.findall(pattern, text)
    
    if len(matches) < 1:
        return []
    
    times = []
    for h, m, ampm in matches:
        hour = int(h)
        minute = int(m)
        
        if ampm:
            ampm = ampm.lower()
            if ampm == 'pm' and hour != 12:
                hour += 12
            elif ampm == 'am' and hour == 12:
                hour = 0
        
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            times.append(f"{hour:02d}:{minute:02d}")
    
    # Remove duplicates while preserving order
    seen = set()
    unique = []
    for t in times:
        if t not in seen:
            seen.add(t)
            unique.append(t)
    
    return unique


def _generate_times_rule_based(frequency: str) -> List[str]:
    """Fallback rule-based schedule generation."""
    freq_lower = frequency.lower()

    # Extract number from frequency text
    numbers = re.findall(r"\d+", freq_lower)
    count = int(numbers[0]) if numbers else 1

    # Named time detection
    if "morning" in freq_lower:
        return ["08:00"]
    if "night" in freq_lower or "bedtime" in freq_lower:
        return ["21:00"]
    if "twice" in freq_lower:
        count = 2
    if "thrice" in freq_lower:
        count = 3

    # Generate evenly spaced times between 07:00 and 22:00
    start_hour = 7
    end_hour = 22
    if count == 1:
        return ["08:00"]

    interval = (end_hour - start_hour) / (count)
    times = []
    for i in range(count):
        hour = start_hour + interval * i
        h = int(hour)
        m = int((hour - h) * 60)
        times.append(f"{h:02d}:{m:02d}")

    return times


def generate_schedule_for_prescription(db: Session, prescription: Prescription) -> List[MedicationSchedule]:
    """
    Generate medication schedule entries for a prescription.

    Uses AI to interpret frequency text and create schedule entries
    for the start_date (and optionally a range of dates).
    Also creates notification records for each schedule entry immediately.
    This is the SINGLE SOURCE OF TRUTH for reminder notifications.
    """
    schedule_type = _classify_type(
        prescription.medication_name,
        prescription.instructions or "",
    )

    times = _generate_times_with_llm(
        prescription.frequency,
        prescription.instructions or "",
    )

    logger.info(
        "Generating schedule: prescription_id=%d, type=%s, times=%s",
        prescription.id, schedule_type, times,
    )

    # ── Determine schedule date range ──
    # If the doctor did NOT specify an end_date, default to exactly 3 days
    # (today, tomorrow, day-after). This prevents the 8-day / 30-day flood.
    # If the doctor DID specify end_date, respect it — but cap at 7 days max.
    start = prescription.start_date

    if prescription.end_date:
        end = prescription.end_date
        # Hard cap at 7 days to prevent runaway schedules
        max_end = start + timedelta(days=6)  # 7 days total (start inclusive)
        if end > max_end:
            logger.warning(
                "Prescription end_date (%s) exceeds 7-day cap for prescription_id=%d — capping at %s",
                end, prescription.id, max_end,
            )
            end = max_end
    else:
        # No end_date given → strictly 3 days only
        end = start + timedelta(days=2)  # start, start+1, start+2 = 3 days total

    total_days = (end - start).days + 1
    logger.info(
        "Schedule date range: start=%s  end=%s  total_days=%d",
        start, end, total_days,
    )

    schedules = []
    current_date = start
    while current_date <= end:
        for time_str in times:
            h, m = map(int, time_str.split(":"))
            schedule = MedicationSchedule(
                prescription_id=prescription.id,
                scheduled_time=time(h, m),
                scheduled_date=current_date,
                type=schedule_type,
                status="pending",
            )
            db.add(schedule)
            schedules.append(schedule)
        current_date += timedelta(days=1)

    db.commit()

    logger.info(
        "Created %d schedule entries for prescription id=%d",
        len(schedules), prescription.id,
    )

    # Notifications are NOT pre-created here.
    # They are derived dynamically from today's pending schedules at query time.
    # Only missed_alert and caretaker_alert notifications are stored as real DB rows
    # (created by the background worker when a medication is missed).
    return schedules
