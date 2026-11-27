from datetime import datetime
from typing import Literal

from pydantic import Field

from app.schemas.common import ORMModel


class FollowerMetricCreate(ORMModel):
    account_id: int
    follower_count: int = Field(ge=0, le=1_000_000_000)
    following_count: int | None = Field(default=None, ge=0)
    media_count: int | None = Field(default=None, ge=0)
    recorded_at: datetime | None = None


class FollowerMetricOut(ORMModel):
    id: int
    account_id: int
    follower_count: int
    following_count: int | None
    media_count: int | None
    source: str
    recorded_at: datetime


class ContentMetricCreate(ORMModel):
    account_id: int
    post_id: str = Field(min_length=1, max_length=64)
    media_type: Literal["IMAGE", "VIDEO", "CAROUSEL_ALBUM", "REEL"] = "IMAGE"
    caption: str | None = Field(default=None, max_length=2200)
    permalink: str | None = Field(default=None, max_length=512)
    likes: int = Field(default=0, ge=0)
    comments: int = Field(default=0, ge=0)
    views: int = Field(default=0, ge=0)
    posted_at: datetime | None = None


class ContentMetricOut(ORMModel):
    id: int
    account_id: int
    post_id: str
    media_type: str
    caption: str | None
    permalink: str | None
    likes: int
    comments: int
    views: int
    source: str
    posted_at: datetime
