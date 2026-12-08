import os
import sys
sys.path.insert(0, os.path.abspath("."))

from backend.app.api.ai_assistant import chat_with_assistant, get_ai_status
from backend.app.models.ai import AIToolLog
from backend.app.models.user import User
from backend.app.schemas.ai import AIChatRequest


def test_ai_status(db):
    admin = db.query(User).filter(User.is_superuser == True).first()
    status = get_ai_status(current_user=admin)
    assert status["status"] == "OPERATIONAL"
    assert status["assistant_name"] == "SKY FASHION AI BUSINESS ASSISTANT"


def test_ai_chat_invokes_structured_tools(db):
    admin = db.query(User).filter(User.is_superuser == True).first()
    req = AIChatRequest(message="What are today's sales and low stock alerts?")
    res = chat_with_assistant(data=req, db=db, current_user=admin)

    assert "Financial Performance" in res.response
    assert "Inventory Alerts" in res.response

    # Verify structured tool execution
    tools_called = [t.tool_name for t in res.tool_calls]
    assert "tool_get_sales_metrics" in tools_called
    assert "tool_get_low_stock_alerts" in tools_called

    # Verify audit tool logs in database
    logs = db.query(AIToolLog).all()
    assert len(logs) > 0


def test_ai_production_recommendation(db):
    admin = db.query(User).filter(User.is_superuser == True).first()
    req = AIChatRequest(message="What should we manufacture in the factory next week?")
    res = chat_with_assistant(data=req, db=db, current_user=admin)

    assert "Factory Operations Summary" in res.response
    tools_called = [t.tool_name for t in res.tool_calls]
    assert "tool_get_production_summary" in tools_called
    assert "tool_recommend_production_and_procurement" in tools_called
