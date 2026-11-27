from sqlalchemy.orm import Session

from app.models.task import ActivityLog


def log_activity(db: Session, owner_id: int | None, message: str, *, category: str = "system",
                 level: str = "info", task_id: int | None = None, commit: bool = True) -> None:
    db.add(ActivityLog(owner_id=owner_id, message=message, category=category, level=level, task_id=task_id))
    if commit:
        db.commit()
