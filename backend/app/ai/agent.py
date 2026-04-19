"""
LangChain Agent — single agent with ChatGroq LLM and database-backed tools.
Uses langgraph's prebuilt react agent (compatible with langchain v1.2+).
"""

from datetime import datetime
from langchain_groq import ChatGroq
from langgraph.prebuilt import create_react_agent

from app.ai.prompts import MEDICAL_ASSISTANT_SYSTEM_PROMPT
from app.ai.tools import ALL_TOOLS
from app.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

# ── Singleton instances ──
_llm = None
_agent = None


def _get_llm() -> ChatGroq:
    """Get or create the ChatGroq LLM instance."""
    global _llm
    if _llm is None:
        _llm = ChatGroq(
            api_key=settings.GROQ_API_KEY,
            model_name="llama-3.3-70b-versatile",
            temperature=0.1,
            max_tokens=1024,
        )
        logger.info("✅ ChatGroq LLM initialized (model: llama-3.3-70b-versatile)")
    return _llm


def _get_agent():
    """Get or create the react agent."""
    global _agent
    if _agent is None:
        llm = _get_llm()
        _agent = create_react_agent(
            llm,
            tools=ALL_TOOLS,
            prompt=MEDICAL_ASSISTANT_SYSTEM_PROMPT,
        )
        logger.info("✅ LangGraph React Agent initialized with %d tools", len(ALL_TOOLS))
    return _agent


async def run_agent(patient_id: int, query: str) -> str:
    """
    Run the AI agent with a patient query.

    The agent will use tools to fetch real patient data and respond accordingly.
    """
    now = datetime.now()
    enriched_query = (
        f"Patient ID: {patient_id}\n"
        f"Current date/time: {now.strftime('%Y-%m-%d %H:%M')}\n"
        f"Patient query: {query}"
    )

    logger.info("🤖 Agent query — patient_id=%d, query='%s'", patient_id, query)

    try:
        agent = _get_agent()
        result = await agent.ainvoke(
            {"messages": [{"role": "user", "content": enriched_query}]}
        )

        # Extract the final AI message from the result
        messages = result.get("messages", [])
        if messages:
            # Get the last AI message
            for msg in reversed(messages):
                content = getattr(msg, "content", None) or ""
                role = getattr(msg, "type", "")
                if role == "ai" and content and not getattr(msg, "tool_calls", None):
                    logger.info("🤖 Agent response: %s", content[:200])
                    return content

        return "I'm sorry, I couldn't process your request."
    except Exception as e:
        logger.error("❌ Agent execution failed: %s", e)
        return f"I'm sorry, I encountered an error processing your request. Please try again. Error: {str(e)}"
