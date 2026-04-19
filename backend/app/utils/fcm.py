"""
Firebase Cloud Messaging utility.

Sends push notifications via FCM. Requires a Firebase service account JSON file.
If Firebase is not configured, notifications are logged but not sent.
"""

import logging
from typing import Optional, Dict

logger = logging.getLogger(__name__)

_firebase_initialized = False

try:
    import firebase_admin
    from firebase_admin import credentials, messaging
    from app.config import settings
    import os

    if os.path.exists(settings.FIREBASE_CREDENTIALS_PATH):
        cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
        firebase_admin.initialize_app(cred)
        _firebase_initialized = True
        logger.info("✅ Firebase Admin SDK initialized successfully.")
    else:
        logger.warning(
            "⚠️  Firebase credentials file not found at '%s'. "
            "FCM notifications will be logged but NOT sent.",
            settings.FIREBASE_CREDENTIALS_PATH,
        )
except Exception as e:
    logger.warning("⚠️  Firebase init failed: %s — notifications will be logged only.", e)


def send_push_notification(
    fcm_token: str,
    title: str,
    body: str,
    data: Optional[Dict[str, str]] = None,
) -> bool:
    """
    Send a push notification via FCM.

    Returns True if sent successfully, False otherwise.
    """
    if not fcm_token:
        logger.warning("No FCM token provided — skipping push notification.")
        return False

    if not _firebase_initialized:
        logger.info(
            "📱 [SIMULATED PUSH] to=%s | title='%s' | body='%s'",
            fcm_token[:20] + "..." if len(fcm_token) > 20 else fcm_token,
            title,
            body,
        )
        return True  # simulate success

    try:
        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data=data or {},
            token=fcm_token,
        )
        response = messaging.send(message)
        logger.info("✅ FCM notification sent: %s", response)
        return True
    except Exception as e:
        logger.error("❌ FCM send failed: %s", e)
        return False


def send_push_to_topic(
    topic: str,
    title: str,
    body: str,
    data: Optional[Dict[str, str]] = None,
) -> bool:
    """Send a push notification to a FCM topic."""
    if not _firebase_initialized:
        logger.info(
            "📱 [SIMULATED TOPIC PUSH] topic=%s | title='%s' | body='%s'",
            topic, title, body,
        )
        return True

    try:
        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data=data or {},
            topic=topic,
        )
        response = messaging.send(message)
        logger.info("✅ FCM topic notification sent: %s", response)
        return True
    except Exception as e:
        logger.error("❌ FCM topic send failed: %s", e)
        return False
