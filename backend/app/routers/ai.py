"""
AI API routes — chat query and voice query.
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from app.utils.logger import get_logger

logger = get_logger(__name__)

from app.database import get_db
from app.ai.agent import run_agent
from app.ai.voice_pipeline import process_voice_query
from app.services import patient_service

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


from app.ai.vision_service import analyze_image

@router.post("/query")
async def chat_query(
    patient_id: int = Form(...),
    query: str = Form(...),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db)
):
    """
    AI Chat Assistant — ask questions about medications, schedule, etc.
    Supports optional image upload for multimodal analysis.
    """
    patient = patient_service.get_patient(db, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # If image is provided, use vision service
    if image:
        logger.info("📸 Processing image query for patient_id=%d", patient_id)
        image_bytes = await image.read()
        if not image_bytes:
            raise HTTPException(status_code=400, detail="Empty image file")
        
        response = await analyze_image(image_bytes, query)
    else:
        # Standard text query
        logger.info("💬 Processing text query for patient_id=%d", patient_id)
        response = await run_agent(patient_id, query)

    return {
        "patient_id": patient_id,
        "query": query,
        "response": response,
        "has_image": image is not None
    }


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
