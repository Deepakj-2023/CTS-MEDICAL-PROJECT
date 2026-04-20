
from app.database import SessionLocal
from app.models.patient import Patient

db = SessionLocal()
try:
    patients = db.query(Patient).all()
    print(f"Total patients: {len(patients)}")
    for p in patients:
        print(f"ID: {p.id}, Name: {p.name}")
finally:
    db.close()
