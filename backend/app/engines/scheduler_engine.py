from apscheduler.schedulers.background import BackgroundScheduler

from app.config import settings
from app.utils.logger import get_logger
from app.workers import scheduled_jobs as jobs

log = get_logger("engine.scheduler")

scheduler = BackgroundScheduler(timezone="UTC", job_defaults={"coalesce": True, "max_instances": 1})


def start_scheduler() -> None:
    if scheduler.running:
        return
    scheduler.add_job(jobs.job_simulation_tick, "interval", seconds=settings.simulation_tick_seconds,
                      id="simulation_tick", replace_existing=True)
    scheduler.add_job(jobs.job_process_due_tasks, "interval", seconds=settings.task_poll_seconds,
                      id="process_due_tasks", replace_existing=True)
    scheduler.add_job(jobs.job_sync_connected_accounts, "interval", hours=settings.real_sync_hours,
                      id="sync_connected_accounts", replace_existing=True)
    scheduler.start()
    log.info("scheduler started with %d jobs", len(scheduler.get_jobs()))


def shutdown_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
