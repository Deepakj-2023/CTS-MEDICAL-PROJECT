"""Models package — import all models so Base.metadata picks them up."""

from app.models.patient import Patient
from app.models.visit import Visit
from app.models.prescription import Prescription
from app.models.medication_schedule import MedicationSchedule
from app.models.notification import Notification

__all__ = [
    "Patient",
    "Visit",
    "Prescription",
    "MedicationSchedule",
    "Notification",
]
