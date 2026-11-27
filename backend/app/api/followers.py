"""REAL follower & content metrics (manual entry or API-synced)."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_account
from app.database import get_db, utcnow
from app.models.follower_metric import ContentMetric, FollowerMetric
from app.models.user import User
from app.schemas.common import Message
from app.schemas.follower import ContentMetricCreate, ContentMetricOut, FollowerMetricCreate, FollowerMetricOut
from app.services import analytics_service

router = APIRouter(prefix="/api/followers", tags=["followers"])


@router.get("/history", response_model=list[FollowerMetricOut])
def history(account_id: int, days: int = Query(30, ge=1, le=3650), db: Session = Depends(get_db),
            user: User = Depends(get_current_user)):
    get_owned_account(account_id, db, user)
    return analytics_service.follower_history(db, account_id, days)


@router.post("/manual", response_model=FollowerMetricOut, status_code=201)
def add_manual_metric(body: FollowerMetricCreate, db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    get_owned_account(body.account_id, db, user)
    m = FollowerMetric(**body.model_dump(exclude={"recorded_at"}), recorded_at=body.recorded_at or utcnow(),
                       source="manual")
    db.add(m)
    db.commit()
    return m


@router.delete("/manual/{metric_id}", response_model=Message)
def delete_metric(metric_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = db.get(FollowerMetric, metric_id)
    if not m:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Metric not found")
    get_owned_account(m.account_id, db, user)
    db.delete(m)
    db.commit()
    return Message(message="Deleted")


@router.get("/content", response_model=list[ContentMetricOut])
def list_content(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_account(account_id, db, user)
    return (db.query(ContentMetric).filter(ContentMetric.account_id == account_id)
            .order_by(ContentMetric.posted_at.desc()).all())


@router.post("/content", response_model=ContentMetricOut, status_code=201)
def upsert_content(body: ContentMetricCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_account(body.account_id, db, user)
    row = db.query(ContentMetric).filter(ContentMetric.account_id == body.account_id,
                                         ContentMetric.post_id == body.post_id).first()
    data = body.model_dump(exclude={"posted_at"})
    if row is None:
        row = ContentMetric(**data, posted_at=body.posted_at or utcnow(), source="manual")
        db.add(row)
    else:
        for k, v in data.items():
            setattr(row, k, v)
        if body.posted_at:
            row.posted_at = body.posted_at
    db.commit()
    return row


@router.delete("/content/{content_id}", response_model=Message)
def delete_content(content_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = db.get(ContentMetric, content_id)
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Post not found")
    get_owned_account(row.account_id, db, user)
    db.delete(row)
    db.commit()
    return Message(message="Deleted")
