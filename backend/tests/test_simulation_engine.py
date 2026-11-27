import pytest

from app.engines.simulation_engine import SimParams, compute_step, generate_series, ideal_count

CURVES = ["linear", "exponential", "logistic", "random_walk"]


@pytest.mark.parametrize("curve", CURVES)
def test_series_lands_exactly_on_target(curve):
    p = SimParams(1000, 1100, 30, curve, volatility=0.3, churn_rate=0.01, seed=7)
    series = generate_series(p)
    assert len(series) == 30
    assert series[-1].follower_count == 1100


@pytest.mark.parametrize("curve", CURVES)
def test_counts_never_negative_and_gain_loss_consistent(curve):
    p = SimParams(50, 5000, 100, curve, volatility=1.0, churn_rate=0.2, seed=3)
    prev = p.starting_count
    for r in generate_series(p):
        assert r.follower_count >= 0
        assert r.gained >= 0 and r.lost >= 0
        assert r.follower_count == prev + r.gained - r.lost
        prev = r.follower_count


def test_deterministic_with_seed():
    p = SimParams(1000, 2000, 50, "random_walk", 0.5, 0.02, seed=99)
    assert generate_series(p) == generate_series(p)
    assert generate_series(p) != generate_series(SimParams(1000, 2000, 50, "random_walk", 0.5, 0.02, seed=100))


def test_live_stepping_matches_batch():
    p = SimParams(1000, 1500, 20, "logistic", 0.2, 0.0, seed=1)
    current = p.starting_count
    for expected in generate_series(p):
        r = compute_step(p, expected.step, current)
        assert r == expected
        current = r.follower_count


def test_decline_supported():
    series = generate_series(SimParams(1000, 800, 10, "linear", 0.0, 0.0, seed=1))
    assert series[-1].follower_count == 800
    assert all(r.gained == 0 for r in series)


def test_ideal_curve_endpoints():
    for curve in CURVES:
        p = SimParams(1000, 4000, 10, curve)
        assert ideal_count(p, 0) == pytest.approx(1000)
        assert ideal_count(p, 10) == pytest.approx(4000)


def test_zero_noise_linear_is_exact():
    series = generate_series(SimParams(1000, 1100, 10, "linear", 0.0, 0.0, seed=1))
    assert [r.follower_count for r in series] == list(range(1010, 1101, 10))
