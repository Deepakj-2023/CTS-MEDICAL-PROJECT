"""
Application configuration — loads from .env file.
"""

from pydantic_settings import BaseSettings
from typing import Optional
import os


class Settings(BaseSettings):
    # ── LLM ──
    GROQ_API_KEY: str = ""

    # ── Firebase ──
    FIREBASE_CREDENTIALS_PATH: str = "./firebase_service_account.json"

    # ── Redis ──
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── Database ──
    DATABASE_URL: str = "sqlite:///./hms.db"

    # ── App ──
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000
    DEBUG: bool = True

    # ── Voice ──
    WHISPER_MODEL: str = "base"
    AUDIO_OUTPUT_DIR: str = "./audio_files"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

# Ensure audio output directory exists
os.makedirs(settings.AUDIO_OUTPUT_DIR, exist_ok=True)
