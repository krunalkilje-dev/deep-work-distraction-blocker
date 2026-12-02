from sqlalchemy import Column, Integer, String, Boolean, DateTime
from datetime import datetime

from .database import Base


class BlockedSite(Base):
    __tablename__ = "blocked_sites"

    id = Column(Integer, primary_key=True, index=True)

    device_id = Column(
        String,
        index=True,
        nullable=False
    )

    domain = Column(
        String,
        index=True,
        nullable=False
    )
    block_type = Column(
        String,
        default="hard",
        nullable=False
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )


class UserSettings(Base):
    __tablename__ = "user_settings"

    id = Column(Integer, primary_key=True, index=True)

    device_id = Column(
        String,
        unique=True,
        index=True,
        nullable=False
    )

    focus_minutes = Column(
        Integer,
        default=25
    )

    short_break_minutes = Column(
        Integer,
        default=5
    )

    long_break_minutes = Column(
        Integer,
        default=15
    )

    cycles_before_long = Column(
        Integer,
        default=4
    )


class FocusSession(Base):
    __tablename__ = "focus_sessions"

    id = Column(Integer, primary_key=True, index=True)

    device_id = Column(
        String,
        index=True,
        nullable=False
    )

    phase = Column(
        String,
        default="focus"
    )

    duration_seconds = Column(
        Integer,
        nullable=False
    )

    completed = Column(
        Boolean,
        default=False
    )

    started_at = Column(
        DateTime,
        default=datetime.utcnow
    )


class BlockEvent(Base):
    __tablename__ = "block_events"

    id = Column(Integer, primary_key=True, index=True)

    device_id = Column(
        String,
        index=True,
        nullable=False
    )

    domain = Column(
        String,
        nullable=False
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )