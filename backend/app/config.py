from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_WEAK_SECRETS = {"change-me-in-.env", ""}
_WEAK_PASSWORDS = {"admin", "admin123", "admin12345", "password", "change-me-now"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True
    )

    app_name: str = "Instagram Growth Bot"
    environment: str = "development"

    database_url: str = "postgresql+psycopg2://igbot:igbot_dev_password@localhost:5433/igbot"

    # Auth
    secret_key: str = "change-me-in-.env"
    access_token_expire_minutes: int = 60 * 12
    admin_username: str = "admin"
    admin_password: str = "admin123"

    # CORS
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    # Instagram (official Instagram API with Instagram Login — Creator/Business accounts)
    instagram_graph_url: str = "https://graph.instagram.com"
    instagram_api_version: str = "v21.0"

    # Scheduler
    scheduler_enabled: bool = True
    simulation_tick_seconds: int = 5
    task_poll_seconds: int = 30
    real_sync_hours: int = 6

    # Security
    docs_enabled: bool = True  # Swagger UI at /docs; forced off in production unless explicitly enabled
    login_max_attempts: int = 5
    login_window_minutes: int = 15

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @model_validator(mode="after")
    def _production_guard(self):
        """Refuse to boot in production with weak or default secrets."""
        if not self.is_production:
            return self
        problems = []
        if self.secret_key in _WEAK_SECRETS or len(self.secret_key) < 32:
            problems.append("SECRET_KEY must be a random value of at least 32 characters")
        if self.admin_password.lower() in _WEAK_PASSWORDS or len(self.admin_password) < 12:
            problems.append("ADMIN_PASSWORD must be at least 12 characters and not a default")
        if "igbot_dev_password" in self.database_url:
            problems.append("DATABASE_URL still uses the development database password")
        if not self.cors_origins or any(not o.startswith("https://") for o in self.cors_origins):
            problems.append("CORS_ORIGINS must list only https:// origins in production")
        if problems:
            raise ValueError("Unsafe production configuration: " + "; ".join(problems))
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
