"""
FastAPI Application — Hospital Management System.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.config import settings
from app.database import create_all_tables
from app.utils.logger import get_logger

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown events."""
    # ── Startup ──
    logger.info("🏥 Starting Hospital Management System...")

    # Import models so they register with Base.metadata
    import app.models  # noqa: F401

    create_all_tables()
    logger.info("✅ Database tables created/verified.")

    # Ensure audio directory exists
    os.makedirs(settings.AUDIO_OUTPUT_DIR, exist_ok=True)

    logger.info("✅ HMS Backend ready at http://%s:%d", settings.APP_HOST, settings.APP_PORT)
    yield

    # ── Shutdown ──
    logger.info("🏥 Shutting down HMS...")


# ── Create FastAPI App ──
app = FastAPI(
    title="Hospital Management System",
    description=(
        "Production-grade HMS with EHR, Agentic AI (LangChain + ChatGroq), "
        "Voice Assistant, and Smart Notification Engine."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS Middleware ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Static file serving for TTS audio ──
os.makedirs(settings.AUDIO_OUTPUT_DIR, exist_ok=True)
app.mount("/audio", StaticFiles(directory=settings.AUDIO_OUTPUT_DIR), name="audio")

# ── Register Routers ──
from app.routers import patients, visits, prescriptions, medications, notifications, ai

app.include_router(patients.router)
app.include_router(visits.router)
app.include_router(prescriptions.router)
app.include_router(medications.router)
app.include_router(notifications.router)
app.include_router(ai.router)


# ── Root Health Check ──
@app.get("/", tags=["Health"])
def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "service": "Hospital Management System",
        "version": "1.0.0",
        "modules": [
            "EHR (Patients, Visits, Prescriptions)",
            "AI Agent (LangChain + ChatGroq)",
            "Voice Assistant (Whisper + gTTS)",
            "Smart Notification Engine (FCM)",
            "Medication Schedule & Reminders",
        ],
    }
