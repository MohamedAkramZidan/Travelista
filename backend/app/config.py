from enum import StrEnum
from functools import lru_cache
from typing import Literal
from urllib.parse import parse_qs, urlparse

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_URL_SCHEMES = {"postgresql", "postgres"}
_SECURE_SSLMODES = {"require", "verify-ca", "verify-full"}


class Environment(StrEnum):
    LOCAL = "local"
    TEST = "test"
    PRODUCTION = "production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: Environment = Environment.LOCAL
    database_url: SecretStr | None = None
    database_connect_timeout: int = Field(default=10, ge=1, le=120)
    # Connection pool (psycopg_pool). Keep max_size within the cluster's connection limit.
    database_pool_min_size: int = Field(default=1, ge=1, le=100)
    database_pool_max_size: int = Field(default=5, ge=1, le=100)
    database_pool_timeout: float = Field(default=10.0, gt=0, le=120)
    database_max_retries: int = Field(default=3, ge=0, le=10)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    @model_validator(mode="after")
    def _validate_pool_sizes(self) -> "Settings":
        if self.database_pool_min_size > self.database_pool_max_size:
            raise ValueError(
                "DATABASE_POOL_MIN_SIZE must not be greater than DATABASE_POOL_MAX_SIZE"
            )
        return self

    @model_validator(mode="after")
    def _validate_database_url(self) -> "Settings":
        if self.database_url is None:
            if self.environment is Environment.TEST:
                return self
            raise ValueError(
                "DATABASE_URL is required when ENVIRONMENT is "
                f"'{self.environment.value}'. See .env.example."
            )

        parsed = urlparse(self.database_url.get_secret_value())
        if parsed.scheme not in _URL_SCHEMES:
            raise ValueError("DATABASE_URL must start with postgresql:// or postgres://")

        if self.environment is Environment.PRODUCTION:
            sslmode = parse_qs(parsed.query).get("sslmode", [""])[0]
            if sslmode not in _SECURE_SSLMODES:
                raise ValueError(
                    "In production DATABASE_URL must set sslmode to one of "
                    + ", ".join(sorted(_SECURE_SSLMODES))
                )
        return self

    @property
    def is_production(self) -> bool:
        return self.environment is Environment.PRODUCTION


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings, validated once on first use."""
    return Settings()