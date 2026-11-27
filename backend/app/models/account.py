from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base, utcnow

ACCOUNT_TYPES = ("personal", "creator", "business")
CONNECTION_MODES = ("manual", "api")


class InstagramAccount(Base):
    __tablename__ = "instagram_accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    username: Mapped[str] = mapped_column(String(64), index=True)
    account_type: Mapped[str] = mapped_column(String(16), default="personal")
    # manual = statistics typed in by hand; api = official Instagram API
    connection_mode: Mapped[str] = mapped_column(String(16), default="manual")
    ig_user_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    access_token_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    token_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_sync_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    follower_metrics = relationship("FollowerMetric", back_populates="account", cascade="all, delete-orphan")
    content_metrics = relationship("ContentMetric", back_populates="account", cascade="all, delete-orphan")

    @property
    def is_api_connected(self) -> bool:
        return self.connection_mode == "api" and bool(self.access_token_encrypted)
