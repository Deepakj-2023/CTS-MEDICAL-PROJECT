"""
Medication schedule Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional
from datetime import date, time, datetime


class ScheduleResponse(BaseModel):
    id: int
    prescription_id: int
    scheduled_time: time
    scheduled_date: date
    type: str
    status: str
    taken_at: Optional[datetime] = None
    missed_reason: Optional[str] = None
    created_at: Optional[datetime] = None
    # Joined fields
    medication_name: Optional[str] = None
    dosage: Optional[str] = None
    instructions: Optional[str] = None

    class Config:
        from_attributes = True


class MarkTakenRequest(BaseModel):
    schedule_id: int


class MarkTakenResponse(BaseModel):
    schedule_id: int
    status: str
    taken_at: datetime
