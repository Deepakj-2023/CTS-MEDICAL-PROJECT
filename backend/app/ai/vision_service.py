"""
Vision Service — Process images using Groq's Vision models.
"""

import base64
from typing import Optional
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage
from app.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

# ── Singleton instances ──
_vision_llm = None

def get_vision_llm() -> ChatGroq:
    """Get or create the ChatGroq Vision LLM instance."""
    global _vision_llm
    if _vision_llm is None:
        _vision_llm = ChatGroq(
            api_key=settings.GROQ_API_KEY,
            model_name="llama-3.2-11b-vision-preview",
            temperature=0.1,
            max_tokens=1024,
        )
        logger.info("✅ Groq Vision LLM initialized (llama-3.2-11b-vision-preview)")
    return _vision_llm

async def analyze_image(image_bytes: bytes, query: str) -> str:
    """
    Analyze an image using Groq Vision model.
    
    Args:
        image_bytes: The image data.
        query: The user's question about the image.
    """
    try:
        llm = get_vision_llm()
        
        # Convert bytes to base64
        base64_image = base64.b64encode(image_bytes).decode('utf-8')
        
        # Prepare the message for the vision model
        # Groq supports the standard OpenAI-style multimodal format
        message = HumanMessage(
            content=[
                {"type": "text", "text": query or "Describe this image in the context of medicine or health."},
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"},
                },
            ]
        )
        
        logger.info("🤖 Vision query: '%s'", query)
        response = await llm.ainvoke([message])
        
        content = response.content
        logger.info("🤖 Vision response: %s", content[:200])
        return content
        
    except Exception as e:
        logger.error("❌ Vision analysis failed: %s", e)
        return f"Sorry, I couldn't analyze the image. Error: {str(e)}"
