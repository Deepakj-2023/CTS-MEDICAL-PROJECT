"""
Prescription Pydantic schemas.
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime


class PrescriptionCreate(BaseModel):
    patient_id: int
    visit_id: Optional[int] = None
    medication_name: str = Field(..., min_length=1, max_length=300)
    dosage: str = Field(..., min_length=1, max_length=100)
    frequency: str = Field(..., min_length=1, max_length=200)  # "3 times daily"
    instructions: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None


class PrescriptionResponse(BaseModel):
    id: int
    patient_id: int
    visit_id: Optional[int] = None
    medication_name: str
    dosage: str
    frequency: str
    instructions: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
