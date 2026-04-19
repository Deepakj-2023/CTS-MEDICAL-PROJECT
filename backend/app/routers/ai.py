"""
AI API routes — chat query and voice query.
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database import get_db
from app.ai.agent import run_agent
from app.ai.voice_pipeline import process_voice_query
from app.services import patient_service

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


class ChatQueryRequest(BaseModel):
    patient_id: int
    query: str


class ChatQueryResponse(BaseModel):
    patient_id: int
    query: str
    response: str


@router.post("/query", response_model=ChatQueryResponse)
async def chat_query(data: ChatQueryRequest, db: Session = Depends(get_db)):
    """
    AI Chat Assistant — ask questions about medications, schedule, etc.

    The AI agent fetches real patient data from the database and responds
    based ONLY on actual prescriptions and schedules.
    """
    patient = patient_service.get_patient(db, data.patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    response = await run_agent(data.patient_id, data.query)

    return ChatQueryResponse(
        patient_id=data.patient_id,
        query=data.query,
        response=response,
    )


@router.post("/voice-query")
async def voice_query(
    patient_id: int = Form(...),
    audio: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """
    Voice Assistant endpoint.

    Flow:
    1. Receive audio file
    2. Speech-to-Text (Whisper)
    3. AI Agent processes transcribed text
    4. Text-to-Speech (gTTS)
    5. Return text response + audio URL

    Accepts: multipart/form-data with 'patient_id' and 'audio' file.
    """
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio file")

    result = await process_voice_query(audio_bytes, audio.filename or "audio.wav", patient_id)

    return {
        "patient_id": patient_id,
        "transcribed_text": result["transcribed_text"],
        "text_response": result["text_response"],
        "audio_url": result["audio_url"],
    }
