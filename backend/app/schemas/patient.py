"""
Patient Pydantic schemas.
"""

from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import date, datetime


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    email: Optional[str] = None
    phone: str = Field(..., min_length=5, max_length=20)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    caretaker_phone: Optional[str] = None
    fcm_token: Optional[str] = None
    notifications_enabled: bool = True
    disease_details: Optional[str] = None


class PatientUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    caretaker_phone: Optional[str] = None
    fcm_token: Optional[str] = None
    notifications_enabled: Optional[bool] = None
    disease_details: Optional[str] = None


class PatientResponse(BaseModel):
    id: int
    name: str
    email: Optional[str] = None
    phone: str
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    caretaker_phone: Optional[str] = None
    fcm_token: Optional[str] = None
    notifications_enabled: bool
    disease_details: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
