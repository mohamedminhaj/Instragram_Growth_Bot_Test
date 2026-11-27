from datetime import datetime
from typing import Literal

from pydantic import Field, model_validator

from app.schemas.common import ORMModel

GrowthCurve = Literal["linear", "exponential", "logistic", "random_walk"]


class SimulationStart(ORMModel):
    name: str = Field(default="Simulation", max_length=128)
    starting_count: int = Field(ge=0, le=100_000_000)
    target_count: int = Field(ge=0, le=100_000_000)
    total_steps: int = Field(default=30, ge=1, le=3650, description="Number of simulated days")
    growth_curve: GrowthCurve = "linear"
    volatility: float = Field(default=0.1, ge=0, le=1)
    churn_rate: float = Field(default=0.0, ge=0, le=0.2)
    seed: int | None = None
    instant: bool = Field(default=False, description="Generate all steps immediately instead of live ticking")

    @model_validator(mode="after")
    def check_target(self):
        if self.growth_curve in ("exponential", "logistic") and self.starting_count == 0:
            raise ValueError("exponential/logistic curves need starting_count > 0")
        return self


class SimulationStop(ORMModel):
    run_id: int


class SimulatedMetricOut(ORMModel):
    step: int
    follower_count: int
    gained: int
    lost: int
    recorded_at: datetime


class SimulationRunOut(ORMModel):
    id: int
    name: str
    starting_count: int
    target_count: int
    current_count: int
    total_steps: int
    steps_done: int
    growth_curve: str
    volatility: float
    churn_rate: float
    seed: int | None
    status: str
    started_at: datetime
    ended_at: datetime | None


class SimulationRunDetail(SimulationRunOut):
    metrics: list[SimulatedMetricOut]
