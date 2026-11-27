"""Job functions executed by the APScheduler background scheduler."""
from __future__ import annotations

from datetime import timedelta

from sqlalchemy.orm import Session

from app.database import SessionLocal, utcnow
from app.engines import real_growth_engine, simulation_engine
from app.models.account import InstagramAccount
from app.models.simulation import SimulationRun
from app.models.task import AutomationTask
from app.services import analytics_service
from app.utils.logger import get_logger
from app.workers.activity import log_activity

log = get_logger("jobs")


# ---------- task handlers ----------

def _account(db: Session, task: AutomationTask) -> InstagramAccount:
    acc = db.get(InstagramAccount, int(task.payload.get("account_id", 0)))
    if not acc or acc.owner_id != task.owner_id:
        raise ValueError("payload.account_id does not reference one of your accounts")
    return acc


def _handle_sync(db: Session, task: AutomationTask) -> str:
    acc = _account(db, task)
    r = real_growth_engine.sync_account(db, acc)
    return f"Synced @{acc.username}: {r['followers']} followers, {r['media_synced']} posts"


def _handle_analytics(db: Session, task: AutomationTask) -> str:
    acc = _account(db, task)
    s = analytics_service.content_summary(db, acc.id)
    d7 = analytics_service.growth_delta(db, acc.id, 7)
    return (f"Analytics @{acc.username}: {s['post_count']} posts, avg engagement rate "
            f"{s['avg_engagement_rate']}%, 7-day follower change {d7}")


def _handle_sim_step(db: Session, task: AutomationTask) -> str:
    run = db.get(SimulationRun, int(task.payload.get("run_id", 0)))
    if not run or run.owner_id != task.owner_id:
        raise ValueError("payload.run_id does not reference one of your simulations")
    steps = max(1, min(int(task.payload.get("steps", 1)), 365))
    res = simulation_engine.advance_run(db, run, steps)
    db.commit()
    return f"[SIMULATED] Run '{run.name}' advanced {len(res)} step(s) → {run.current_count} simulated followers"


def _handle_reminder(db: Session, task: AutomationTask) -> str:
    return f"Publishing reminder: {task.payload.get('message') or task.title}"


HANDLERS = {
    "sync_account": (_handle_sync, "real"),
    "run_analytics": (_handle_analytics, "real"),
    "run_simulation_step": (_handle_sim_step, "simulation"),
    "publish_reminder": (_handle_reminder, "task"),
}


def execute_task(db: Session, task: AutomationTask) -> None:
    handler, category = HANDLERS[task.task_type]
    task.status = "running"
    db.commit()
    try:
        msg = handler(db, task)
        level = "info"
        task.status = "done"
    except Exception as e:  # noqa: BLE001 — record any failure in the task log
        db.rollback()
        msg, level = f"Task '{task.title}' failed: {e}", "error"
        task.status = "failed"
        log.warning(msg)
    task.last_run_at = utcnow()
    if task.repeat_minutes and task.status != "cancelled":
        task.status = "pending"
        task.scheduled_at = utcnow() + timedelta(minutes=task.repeat_minutes)
    db.commit()
    log_activity(db, task.owner_id, msg, category=category, level=level, task_id=task.id)


# ---------- scheduled jobs ----------

def job_simulation_tick() -> None:
    with SessionLocal() as db:
        simulation_engine.tick_all_running(db)


def job_process_due_tasks() -> None:
    with SessionLocal() as db:
        due = (db.query(AutomationTask)
               .filter(AutomationTask.status == "pending", AutomationTask.scheduled_at <= utcnow())
               .order_by(AutomationTask.scheduled_at).limit(20).all())
        for t in due:
            execute_task(db, t)


def job_sync_connected_accounts() -> None:
    with SessionLocal() as db:
        accs = db.query(InstagramAccount).filter(InstagramAccount.connection_mode == "api",
                                                 InstagramAccount.access_token_encrypted.isnot(None)).all()
        for acc in accs:
            try:
                real_growth_engine.sync_account(db, acc)
                log_activity(db, acc.owner_id, f"Auto-sync @{acc.username} complete", category="real")
            except real_growth_engine.SyncError as e:
                log_activity(db, acc.owner_id, f"Auto-sync @{acc.username} failed: {e}", category="real",
                             level="error")


def scheduler_status() -> dict:
    from app.engines.scheduler_engine import scheduler

    if not scheduler.running:
        return {"running": False, "jobs": []}
    return {
        "running": True,
        "jobs": [{"id": j.id, "next_run": j.next_run_time.isoformat() if j.next_run_time else None}
                 for j in scheduler.get_jobs()],
    }
