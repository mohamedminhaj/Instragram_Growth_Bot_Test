"""Fake Follower Simulation API — local, artificial data only."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database import get_db
from app.engines import simulation_engine
from app.models.simulation import SimulationRun
from app.models.user import User
from app.schemas.common import Message
from app.schemas.simulation import SimulationRunDetail, SimulationRunOut, SimulationStart, SimulationStop
from app.workers.activity import log_activity

router = APIRouter(prefix="/api/simulation", tags=["simulation"])


def _owned_run(db: Session, run_id: int, user: User) -> SimulationRun:
    run = db.get(SimulationRun, run_id)
    if not run or run.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Simulation run not found")
    return run


@router.post("/start", response_model=SimulationRunOut, status_code=201)
def start(body: SimulationStart, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    run = simulation_engine.start_simulation(db, user.id, **body.model_dump())
    mode = "instantly" if body.instant else "live"
    log_activity(db, user.id, f"Simulation '{run.name}' started {mode}: {run.starting_count} → {run.target_count} "
                              f"over {run.total_steps} steps", category="simulation")
    return run


@router.post("/stop", response_model=SimulationRunOut)
def stop(body: SimulationStop, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    run = simulation_engine.stop_simulation(db, _owned_run(db, body.run_id, user))
    log_activity(db, user.id, f"Simulation '{run.name}' stopped at {run.current_count}", category="simulation")
    return run


@router.post("/{run_id}/step", response_model=SimulationRunOut)
def step(run_id: int, steps: int = 1, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    run = _owned_run(db, run_id, user)
    if run.status != "running":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Run is {run.status}")
    simulation_engine.advance_run(db, run, max(1, min(steps, 365)))
    db.commit()
    return run


@router.get("/history", response_model=list[SimulationRunOut])
def history(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return (db.query(SimulationRun).filter(SimulationRun.owner_id == user.id)
            .order_by(SimulationRun.started_at.desc()).all())


@router.get("/{run_id}", response_model=SimulationRunDetail)
def detail(run_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _owned_run(db, run_id, user)


@router.delete("/{run_id}", response_model=Message)
def delete(run_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.delete(_owned_run(db, run_id, user))
    db.commit()
    return Message(message="Simulation deleted")
