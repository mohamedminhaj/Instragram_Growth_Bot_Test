"""SIMULATED follower data. Never mixed into real follower reporting."""
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base, utcnow

SIM_STATUSES = ("running", "stopped", "completed")
GROWTH_CURVES = ("linear", "exponential", "logistic", "random_walk")


class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(128), default="Simulation")
    starting_count: Mapped[int] = mapped_column(Integer)
    target_count: Mapped[int] = mapped_column(Integer)
    current_count: Mapped[int] = mapped_column(Integer)
    total_steps: Mapped[int] = mapped_column(Integer)  # e.g. number of simulated days
    steps_done: Mapped[int] = mapped_column(Integer, default=0)
    growth_curve: Mapped[str] = mapped_column(String(16), default="linear")
    volatility: Mapped[float] = mapped_column(Float, default=0.1)  # 0..1 noise factor
    churn_rate: Mapped[float] = mapped_column(Float, default=0.0)  # fraction of followers lost per step
    seed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(16), default="running", index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    metrics = relationship(
        "SimulatedMetric", back_populates="run", cascade="all, delete-orphan", order_by="SimulatedMetric.step"
    )


class SimulatedMetric(Base):
    __tablename__ = "simulated_metrics"

    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("simulation_runs.id", ondelete="CASCADE"), index=True)
    step: Mapped[int] = mapped_column(Integer)
    follower_count: Mapped[int] = mapped_column(Integer)
    gained: Mapped[int] = mapped_column(Integer, default=0)
    lost: Mapped[int] = mapped_column(Integer, default=0)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    run = relationship("SimulationRun", back_populates="metrics")
