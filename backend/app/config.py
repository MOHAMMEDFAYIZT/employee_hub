from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Employee Management System"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"

    # Security / JWT (must be provided via environment variables)
    SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # PostgreSQL runtime configuration (app_user)
    DATABASE_URL: str = ""
    POSTGRES_HOST: str = ""
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = ""
    POSTGRES_USER: str = ""
    POSTGRES_PASSWORD: str = ""

    # PostgreSQL migration configuration (migration_user)
    MIGRATION_DATABASE_URL: str = ""

    @property
    def sqlalchemy_database_url(self) -> str:
        """Return the runtime database URL, or empty string if unconfigured."""
        if self.DATABASE_URL:
            return self.DATABASE_URL
        if all([self.POSTGRES_HOST, self.POSTGRES_DB, self.POSTGRES_USER, self.POSTGRES_PASSWORD]):
            url = URL.create(
                drivername="postgresql+psycopg2",
                username=self.POSTGRES_USER,
                password=self.POSTGRES_PASSWORD,
                host=self.POSTGRES_HOST,
                port=self.POSTGRES_PORT,
                database=self.POSTGRES_DB,
            )
            return url.render_as_string(hide_password=False)
        return ""

    @property
    def migration_database_url(self) -> str:
        """Return the migration database URL, falling back to runtime URL if unset."""
        return self.MIGRATION_DATABASE_URL or self.sqlalchemy_database_url


settings = Settings()
