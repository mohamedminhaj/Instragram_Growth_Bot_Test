import pytest
from pydantic import ValidationError

from app.config import Settings
from app.utils.rate_limit import LoginRateLimiter

STRONG = dict(
    environment="production",
    secret_key="x" * 48,
    admin_password="A-very-strong-pass-123",
    database_url="postgresql+psycopg2://igbot:Strong_db_pw@db:5432/igbot",
    cors_origins=["https://growth.example.org"],
)


def test_production_accepts_strong_config():
    s = Settings(_env_file=None, **STRONG)
    assert s.is_production


@pytest.mark.parametrize("override,needle", [
    ({"secret_key": "change-me-in-.env"}, "SECRET_KEY"),
    ({"secret_key": "short"}, "SECRET_KEY"),
    ({"admin_password": "admin12345"}, "ADMIN_PASSWORD"),
    ({"admin_password": "short"}, "ADMIN_PASSWORD"),
    ({"database_url": "postgresql+psycopg2://igbot:igbot_dev_password@db/igbot"}, "DATABASE_URL"),
    ({"cors_origins": ["http://growth.example.org"]}, "CORS_ORIGINS"),
    ({"cors_origins": []}, "CORS_ORIGINS"),
])
def test_production_rejects_weak_config(override, needle):
    with pytest.raises(ValidationError, match=needle):
        Settings(_env_file=None, **{**STRONG, **override})


def test_development_allows_defaults():
    assert not Settings(_env_file=None, environment="development", secret_key="dev").is_production


def test_rate_limiter_blocks_then_resets():
    rl = LoginRateLimiter(max_attempts=3, window_seconds=60)
    for _ in range(3):
        assert rl.retry_after("ip") == 0
        rl.fail("ip")
    assert rl.retry_after("ip") > 0
    assert rl.retry_after("other-ip") == 0
    rl.reset("ip")
    assert rl.retry_after("ip") == 0


def test_login_rate_limited_via_api(client):
    for _ in range(5):
        assert client.post("/api/auth/login", json={"username": "admin", "password": "wrong"}).status_code == 401
    r = client.post("/api/auth/login", json={"username": "admin", "password": "test-password"})
    assert r.status_code == 429 and "Retry-After" in r.headers
