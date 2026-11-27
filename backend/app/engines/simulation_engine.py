"""Fake Follower Simulation Engine.

Generates *artificial* follower counts in the local database only. It never talks to
Instagram, never creates accounts, and its numbers are stored in simulation tables
(simulation_runs / simulated_metrics) that are kept apart from real follower metrics.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.database import utcnow
from app.models.simulation import SimulatedMetric, SimulationRun
from app.utils.logger import get_logger

log = get_logger("engine.simulation")


@dataclass(frozen=True)
class SimParams:
    starting_count: int
    target_count: int
    total_steps: int
    growth_curve: str = "linear"
    volatility: float = 0.1
    churn_rate: float = 0.0
    seed: int = 0


@dataclass(frozen=True)
class StepResult:
    step: int
    follower_count: int
    gained: int
    lost: int


def ideal_count(p: SimParams, step: int) -> float:
    """Where the curve says the count should be after `step` of `total_steps`."""
    s, t, n = p.starting_count, p.target_count, p.total_steps
    frac = min(max(step / n, 0.0), 1.0)
    if p.growth_curve == "exponential" and s > 0 and t > 0:
        return s * (t / s) ** frac
    if p.growth_curve == "logistic":
        def sig(x: float) -> float:
            return 1 / (1 + math.exp(-x))
        lo, hi = sig(-6), sig(6)
        return s + (t - s) * (sig(-6 + 12 * frac) - lo) / (hi - lo)
    return s + (t - s) * frac  # linear and random_walk share a straight-line trend


def compute_step(p: SimParams, step: int, current: int) -> StepResult:
    """Pure, deterministic: same params + step + current => same result."""
    rng = random.Random(p.seed * 1_000_003 + step)
    avg_step = abs(p.target_count - p.starting_count) / p.total_steps or 1.0
    noise_scale = avg_step * p.volatility * (3.0 if p.growth_curve == "random_walk" else 1.0)

    lost = 0
    if p.churn_rate > 0 and current > 0:
        lost = int(round(current * p.churn_rate * rng.uniform(0.5, 1.5)))

    if step >= p.total_steps:
        net = p.target_count - current  # land exactly on target
    else:
        net = int(round(ideal_count(p, step) - current + rng.gauss(0, noise_scale)))

    gained = net + lost
    if gained < 0:
        lost -= gained
        gained = 0
    lost = min(lost, current + gained)
    new_count = current + gained - lost
    return StepResult(step=step, follower_count=new_count, gained=gained, lost=lost)


def generate_series(p: SimParams) -> list[StepResult]:
    current = p.starting_count
    out: list[StepResult] = []
    for step in range(1, p.total_steps + 1):
        r = compute_step(p, step, current)
        out.append(r)
        current = r.follower_count
    return out


def params_of(run: SimulationRun) -> SimParams:
    return SimParams(
        starting_count=run.starting_count,
        target_count=run.target_count,
        total_steps=run.total_steps,
        growth_curve=run.growth_curve,
        volatility=run.volatility,
        churn_rate=run.churn_rate,
        seed=run.seed or 0,
    )


# ---------- DB operations ----------

def start_simulation(db: Session, owner_id: int, *, instant: bool = False, **fields) -> SimulationRun:
    if fields.get("seed") is None:
        fields["seed"] = random.randint(1, 2**31 - 1)
    run = SimulationRun(owner_id=owner_id, current_count=fields["starting_count"], status="running", **fields)
    db.add(run)
    db.flush()
    db.add(SimulatedMetric(run_id=run.id, step=0, follower_count=run.starting_count))
    if instant:
        advance_run(db, run, run.total_steps)
    db.commit()
    db.refresh(run)
    log.info("simulation %s started (%s -> %s over %s steps)", run.id, run.starting_count, run.target_count, run.total_steps)
    return run


def advance_run(db: Session, run: SimulationRun, steps: int = 1) -> list[StepResult]:
    if run.status != "running":
        return []
    p = params_of(run)
    results = []
    for _ in range(steps):
        if run.steps_done >= run.total_steps:
            break
        r = compute_step(p, run.steps_done + 1, run.current_count)
        db.add(SimulatedMetric(run_id=run.id, step=r.step, follower_count=r.follower_count, gained=r.gained, lost=r.lost))
        run.steps_done = r.step
        run.current_count = r.follower_count
        results.append(r)
    if run.steps_done >= run.total_steps:
        run.status = "completed"
        run.ended_at = utcnow()
    return results


def stop_simulation(db: Session, run: SimulationRun) -> SimulationRun:
    if run.status == "running":
        run.status = "stopped"
        run.ended_at = utcnow()
        db.commit()
    return run


def tick_all_running(db: Session) -> int:
    """Advance every running simulation by one step. Used by the scheduler."""
    runs = db.query(SimulationRun).filter(SimulationRun.status == "running").all()
    for run in runs:
        advance_run(db, run, 1)
    if runs:
        db.commit()
    return len(runs)
