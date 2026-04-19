"""
Voice Pipeline — Speech-to-Text (Whisper) + Text-to-Speech (gTTS).
"""

import os
import uuid
import tempfile
from pathlib import Path

from app.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

# ── Whisper STT ──
_whisper_model = None


def _get_whisper_model():
    """Lazy-load Whisper model."""
    global _whisper_model
    if _whisper_model is None:
        try:
            import whisper
            model_name = settings.WHISPER_MODEL
            logger.info("Loading Whisper model '%s' (this may take a moment)...", model_name)
            _whisper_model = whisper.load_model(model_name)
            logger.info("✅ Whisper model '%s' loaded successfully.", model_name)
        except ImportError:
            logger.error("❌ Whisper not installed. Install with: pip install openai-whisper")
            raise
        except Exception as e:
            logger.error("❌ Failed to load Whisper model: %s", e)
            raise
    return _whisper_model


async def speech_to_text(audio_bytes: bytes, filename: str = "audio.wav") -> str:
    """
    Convert audio bytes to text using OpenAI Whisper.

    Args:
        audio_bytes: Raw audio file bytes
        filename: Original filename (used for extension detection)

    Returns:
        Transcribed text string
    """
    # Save to temp file (Whisper needs a file path)
    suffix = Path(filename).suffix or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        model = _get_whisper_model()
        result = model.transcribe(tmp_path, language="en")
        text = result.get("text", "").strip()
        logger.info("🎤 STT result: '%s'", text[:100])
        return text
    finally:
        # Clean up temp file
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


async def text_to_speech(text: str) -> str:
    """
    Convert text to speech using gTTS.

    Args:
        text: Text to convert to speech

    Returns:
        Path to the generated audio file (relative URL)
    """
    try:
        from gtts import gTTS

        # Generate unique filename
        audio_id = uuid.uuid4().hex[:12]
        filename = f"response_{audio_id}.mp3"
        filepath = os.path.join(settings.AUDIO_OUTPUT_DIR, filename)

        # Ensure output directory exists
        os.makedirs(settings.AUDIO_OUTPUT_DIR, exist_ok=True)

        tts = gTTS(text=text, lang="en", slow=False)
        tts.save(filepath)

        logger.info("🔊 TTS generated: %s", filename)
        return f"/audio/{filename}"

    except ImportError:
        logger.error("❌ gTTS not installed. Install with: pip install gtts")
        raise
    except Exception as e:
        logger.error("❌ TTS generation failed: %s", e)
        raise


async def process_voice_query(audio_bytes: bytes, filename: str, patient_id: int) -> dict:
    """
    Full voice pipeline:
    1. Audio → STT → text
    2. Text → AI Agent → response text
    3. Response text → TTS → audio file

    Returns dict with text_response and audio_url.
    """
    from app.ai.agent import run_agent

    # Step 1: Speech to Text
    transcribed_text = await speech_to_text(audio_bytes, filename)
    if not transcribed_text:
        return {
            "transcribed_text": "",
            "text_response": "I couldn't understand the audio. Please try again.",
            "audio_url": None,
        }

    # Step 2: AI Agent processing
    ai_response = await run_agent(patient_id, transcribed_text)

    # Step 3: Text to Speech
    try:
        audio_url = await text_to_speech(ai_response)
    except Exception:
        audio_url = None

    return {
        "transcribed_text": transcribed_text,
        "text_response": ai_response,
        "audio_url": audio_url,
    }
