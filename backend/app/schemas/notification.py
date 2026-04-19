"""
Notification Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class NotificationResponse(BaseModel):
    id: int
    patient_id: int
    schedule_id: Optional[int] = None
    title: str
    body: str
    type: str
    status: str
    is_read: bool
    sent_at: Optional[datetime] = None
    snoozed_until: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SnoozeRequest(BaseModel):
    notification_id: int
    snooze_minutes: int = 5  # default 5 minutes


class NotificationSettingsUpdate(BaseModel):
    notifications_enabled: bool
