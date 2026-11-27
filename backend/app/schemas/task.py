from datetime import datetime
from typing import Any, Literal

from pydantic import Field

from app.schemas.common import ORMModel

TaskType = Literal["sync_account", "run_analytics", "run_simulation_step", "publish_reminder"]


class TaskCreate(ORMModel):
    task_type: TaskType
    title: str = Field(default="", max_length=200)
    payload: dict[str, Any] = Field(default_factory=dict)
    scheduled_at: datetime | None = None
    repeat_minutes: int | None = Field(default=None, ge=5, le=60 * 24 * 30)


class TaskOut(ORMModel):
    id: int
    task_type: str
    title: str
    payload: dict[str, Any]
    status: str
    scheduled_at: datetime
    repeat_minutes: int | None
    last_run_at: datetime | None
    created_at: datetime


class ActivityLogOut(ORMModel):
    id: int
    task_id: int | None
    level: str
    category: str
    message: str
    created_at: datetime
