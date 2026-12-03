from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import TimestampMixin, utc_now


class CompanySetting(Base, TimestampMixin):
    __tablename__ = "company_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(100), unique=True, index=True, nullable=False)
    value = Column(Text, nullable=False)
    data_type = Column(String(50), default="string", nullable=False)  # string, number, boolean, json
    description = Column(String(255), nullable=True)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    channel = Column(String(50), default="EMAIL", nullable=False)  # EMAIL, IN_APP, SMS
    is_read = Column(Boolean, default=False, nullable=False)
    sent_at = Column(DateTime, default=utc_now, nullable=False)

    user = relationship("User")


class ClientTerminal(Base, TimestampMixin):
    __tablename__ = "client_terminals"

    id = Column(Integer, primary_key=True, index=True)
    terminal_id = Column(String(100), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    ip_address = Column(String(64), nullable=True, index=True)
    user_agent = Column(String(255), nullable=True)
    last_user_email = Column(String(150), nullable=True)
    last_seen_at = Column(DateTime, default=utc_now, nullable=False)
    is_enabled = Column(Boolean, default=True, nullable=False)
    block_ip = Column(Boolean, default=False, nullable=False)
    disabled_by = Column(String(50), nullable=True)  # 'developer' | 'admin' | None
    disabled_reason = Column(Text, nullable=True)

