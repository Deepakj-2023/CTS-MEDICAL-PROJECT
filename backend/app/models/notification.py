"""
Notification ORM model.
"""

from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    schedule_id = Column(
        Integer,
        ForeignKey("medication_schedules.id", ondelete="SET NULL"),
        nullable=True,
    )
    title = Column(String(300), nullable=False)
    body = Column(Text, nullable=False)
    type = Column(String(30), nullable=False, default="reminder")  # reminder | missed_alert | caretaker_alert
    status = Column(String(20), nullable=False, default="sent")  # sent | read | snoozed
    is_read = Column(Boolean, default=False)
    sent_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    snoozed_until = Column(DateTime, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # ── Relationships ──
    patient = relationship("Patient", back_populates="notifications")
    schedule = relationship("MedicationSchedule", back_populates="notifications")

    def __repr__(self):
        return f"<Notification(id={self.id}, type='{self.type}', title='{self.title}')>"
