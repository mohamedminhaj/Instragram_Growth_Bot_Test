from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database import get_db, utcnow
from app.models.task import ActivityLog, AutomationTask
from app.models.user import User
from app.schemas.task import ActivityLogOut, TaskCreate, TaskOut
from app.workers.scheduled_jobs import execute_task

router = APIRouter(prefix="/api", tags=["tasks"])


def _owned_task(db: Session, task_id: int, user: User) -> AutomationTask:
    t = db.get(AutomationTask, task_id)
    if not t or t.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Task not found")
    return t


@router.get("/tasks", response_model=list[TaskOut])
def list_tasks(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return (db.query(AutomationTask).filter(AutomationTask.owner_id == user.id)
            .order_by(AutomationTask.scheduled_at.desc()).all())


@router.post("/tasks", response_model=TaskOut, status_code=201)
def create_task(body: TaskCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    t = AutomationTask(owner_id=user.id, **body.model_dump(exclude={"scheduled_at"}),
                       scheduled_at=body.scheduled_at or utcnow())
    if not t.title:
        t.title = t.task_type.replace("_", " ").capitalize()
    db.add(t)
    db.commit()
    return t


@router.post("/tasks/{task_id}/run", response_model=TaskOut)
def run_now(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    t = _owned_task(db, task_id, user)
    execute_task(db, t)
    return t


@router.post("/tasks/{task_id}/cancel", response_model=TaskOut)
def cancel(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    t = _owned_task(db, task_id, user)
    if t.status in ("pending", "failed"):
        t.status = "cancelled"
        db.commit()
    return t


@router.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.delete(_owned_task(db, task_id, user))
    db.commit()


@router.get("/logs", response_model=list[ActivityLogOut])
def logs(limit: int = Query(100, ge=1, le=1000), category: str | None = None,
         db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = db.query(ActivityLog).filter(ActivityLog.owner_id == user.id)
    if category:
        q = q.filter(ActivityLog.category == category)
    return q.order_by(ActivityLog.created_at.desc()).limit(limit).all()
