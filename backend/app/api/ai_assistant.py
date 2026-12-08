from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_user, get_db, require_permission
from backend.app.core.config import settings
from backend.app.models.ai import AIConversation, AIToolLog
from backend.app.models.user import User
from backend.app.schemas.ai import AIChatRequest, AIChatResponse, AIToolCallInfo
from backend.app.services.ai_service import ai_assistant

router = APIRouter()


@router.get("/status")
def get_ai_status(current_user: User = Depends(get_current_user)):
    """Returns the operational status, provider model, and configuration of SKY FASHION AI."""
    return {
        "assistant_name": "SKY FASHION AI BUSINESS ASSISTANT",
        "provider": settings.AI_PROVIDER,
        "model": settings.AI_MODEL,
        "is_api_key_configured": bool(settings.AI_API_KEY),
        "execution_mode": "Enterprise Structured BI Tool Engine",
        "status": "OPERATIONAL"
    }


@router.post("/chat", response_model=AIChatResponse)
def chat_with_assistant(
    data: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ai:access"))
):
    """
    Submits a natural language inquiry to SKY FASHION AI.
    Executes authorized read-only business tools and formats insights.
    """
    session_id = data.session_id or f"ai-session-{current_user.id}-{int(datetime.now(timezone.utc).timestamp())}"

    response_text, tool_calls = ai_assistant.process_message(
        db=db,
        user_message=data.message,
        user_id=current_user.id,
        session_id=session_id
    )

    formatted_tool_calls = [
        AIToolCallInfo(
            tool_name=tc["tool_name"],
            arguments=tc["arguments"],
            result=tc["result"],
            execution_time_ms=tc["execution_time_ms"]
        )
        for tc in tool_calls
    ]

    return AIChatResponse(
        response=response_text,
        session_id=session_id,
        tool_calls=formatted_tool_calls,
        timestamp=datetime.now(timezone.utc)
    )


@router.get("/tools/logs")
def list_tool_execution_logs(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("ai:access"))
):
    """Audits the recent automated tool invocations executed by the AI assistant."""
    logs = db.query(AIToolLog).order_by(AIToolLog.id.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "tool_name": l.tool_name,
            "arguments": l.arguments_json,
            "result_preview": l.result_json[:200] if l.result_json else None,
            "execution_time_ms": l.execution_time_ms,
            "created_at": l.created_at.isoformat()
        }
        for l in logs
    ]

