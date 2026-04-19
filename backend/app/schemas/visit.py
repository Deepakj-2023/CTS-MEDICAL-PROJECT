"""
Visit Pydantic schemas.
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class VisitCreate(BaseModel):
    patient_id: int
    doctor_id: Optional[int] = None
    doctor_name: str = Field(..., min_length=1, max_length=200)
    visit_date: Optional[datetime] = None
    diagnosis: Optional[str] = None
    notes: Optional[str] = None


class VisitResponse(BaseModel):
    id: int
    patient_id: int
    doctor_id: Optional[int] = None
    doctor_name: str
    visit_date: Optional[datetime] = None
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
