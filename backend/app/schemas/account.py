from datetime import datetime
from typing import Literal

from pydantic import Field, field_validator

from app.schemas.common import ORMModel

AccountType = Literal["personal", "creator", "business"]

USERNAME_PATTERN = r"^[A-Za-z0-9._]{1,30}$"


class AccountCreate(ORMModel):
    username: str = Field(pattern=USERNAME_PATTERN)
    account_type: AccountType = "personal"

    @field_validator("username", mode="before")
    @classmethod
    def strip_at(cls, v: str) -> str:
        return v.strip().lstrip("@") if isinstance(v, str) else v


class AccountConnect(ORMModel):
    """Connect via the official Instagram API using a long-lived access token
    generated in the Meta developer dashboard (Instagram API with Instagram Login)."""

    access_token: str = Field(min_length=20, max_length=1024)


class AccountUpdate(ORMModel):
    account_type: AccountType | None = None


class AccountOut(ORMModel):
    id: int
    username: str
    account_type: str
    connection_mode: str
    ig_user_id: str | None
    is_api_connected: bool
    last_synced_at: datetime | None
    last_sync_error: str | None
    created_at: datetime
    latest_follower_count: int | None = None
