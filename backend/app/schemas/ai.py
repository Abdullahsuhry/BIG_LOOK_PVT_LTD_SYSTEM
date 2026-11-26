from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class AIChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None


class AIToolCallInfo(BaseModel):
    tool_name: str
    arguments: Dict[str, Any]
    result: Any
    execution_time_ms: int


class AIChatResponse(BaseModel):
    response: str
    session_id: str
    tool_calls: List[AIToolCallInfo] = []
    timestamp: datetime

