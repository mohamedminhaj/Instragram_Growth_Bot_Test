from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_owned_account
from app.database import get_db
from app.models.account import InstagramAccount
from app.models.simulation import SimulationRun
from app.models.task import ActivityLog, AutomationTask
from app.models.user import User
from app.services import analytics_service, content_service
from app.workers.scheduled_jobs import scheduler_status

router = APIRouter(prefix="/api", tags=["analytics"])


@router.get("/analytics")
def analytics(account_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_account(account_id, db, user)
    posts = content_service.load_posts(db, account_id)
    return {
        "summary": analytics_service.content_summary(db, account_id),
        "growth": {
            "delta_7d": analytics_service.growth_delta(db, account_id, 7),
            "delta_30d": analytics_service.growth_delta(db, account_id, 30),
        },
        "posting_times": content_service.posting_time_performance(posts),
        "hashtags": content_service.hashtag_performance(posts)[:20],
        "caption_lengths": content_service.caption_length_performance(posts),
    }


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Real and simulated numbers are returned in SEPARATE sections and never summed."""
    accounts = db.query(InstagramAccount).filter(InstagramAccount.owner_id == user.id).order_by(InstagramAccount.id).all()
    primary = accounts[0] if accounts else None
    real = None
    if primary:
        latest = analytics_service.latest_followers(db, primary.id)
        real = {
            "account_id": primary.id,
            "username": primary.username,
            "account_type": primary.account_type,
            "connection_mode": primary.connection_mode,
            "is_api_connected": primary.is_api_connected,
            "followers": latest.follower_count if latest else None,
            "delta_7d": analytics_service.growth_delta(db, primary.id, 7),
            "history": [{"recorded_at": m.recorded_at, "follower_count": m.follower_count}
                        for m in analytics_service.follower_history(db, primary.id, 30)],
            "last_synced_at": primary.last_synced_at,
        }

    runs = db.query(SimulationRun).filter(SimulationRun.owner_id == user.id)
    latest_run = runs.order_by(SimulationRun.started_at.desc()).first()
    simulation = {
        "running_count": runs.filter(SimulationRun.status == "running").count(),
        "latest_run": None,
    }
    if latest_run:
        simulation["latest_run"] = {
            "id": latest_run.id, "name": latest_run.name, "status": latest_run.status,
            "followers": latest_run.current_count, "starting_count": latest_run.starting_count,
            "target_count": latest_run.target_count, "steps_done": latest_run.steps_done,
            "total_steps": latest_run.total_steps,
            "history": [{"step": m.step, "follower_count": m.follower_count} for m in latest_run.metrics],
        }

    pending = db.query(AutomationTask).filter(AutomationTask.owner_id == user.id,
                                              AutomationTask.status == "pending").count()
    logs = (db.query(ActivityLog).filter(ActivityLog.owner_id == user.id)
            .order_by(ActivityLog.created_at.desc()).limit(8).all())
    return {
        "real": real,
        "simulation": simulation,
        "accounts_count": len(accounts),
        "pending_tasks": pending,
        "scheduler": scheduler_status(),
        "recent_activity": [{"id": l.id, "category": l.category, "level": l.level, "message": l.message,
                             "created_at": l.created_at} for l in logs],
    }
