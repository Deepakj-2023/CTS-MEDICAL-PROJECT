"""
MedicationSchedule ORM model.
"""

from sqlalchemy import Column, Integer, String, Date, Time, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base


class MedicationSchedule(Base):
    __tablename__ = "medication_schedules"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    prescription_id = Column(
        Integer,
        ForeignKey("prescriptions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scheduled_time = Column(Time, nullable=False)
    scheduled_date = Column(Date, nullable=False, index=True)
    type = Column(String(20), nullable=False, default="medicine")  # medicine | water | other
    status = Column(String(20), nullable=False, default="pending")  # pending | taken | missed
    taken_at = Column(DateTime, nullable=True)
    missed_reason = Column(String(500), nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    # ── Relationships ──
    prescription = relationship("Prescription", back_populates="schedules")
    notifications = relationship("Notification", back_populates="schedule", cascade="all, delete-orphan")

    def __repr__(self):
        return (
            f"<MedicationSchedule(id={self.id}, "
            f"time={self.scheduled_time}, status='{self.status}')>"
        )
