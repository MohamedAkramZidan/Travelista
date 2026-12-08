import pytest
from pydantic import ValidationError

from backend.app.config import Environment, Settings

LOCAL_URL = "postgresql://root@localhost:26257/travelsta?sslmode=disable"
CLOUD_URL = "postgresql://user:s3cret@host.cockroachlabs.cloud:26257/travelsta?sslmode=verify-full"


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    for name in (
        "DATABASE_CONNECT_TIMEOUT",
        "DATABASE_POOL_MIN_SIZE",
        "DATABASE_POOL_MAX_SIZE",
        "DATABASE_POOL_TIMEOUT",
        "DATABASE_MAX_RETRIES",
        "LOG_LEVEL",
    ):
        monkeypatch.delenv(name, raising=False)


def make(**kwargs) -> Settings:
    return Settings(_env_file=None, **kwargs)


def test_reads_values_from_environment(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "local")
    monkeypatch.setenv("DATABASE_URL", LOCAL_URL)
    monkeypatch.setenv("DATABASE_CONNECT_TIMEOUT", "5")

    settings = make()

    assert settings.environment is Environment.LOCAL
    assert settings.database_url.get_secret_value() == LOCAL_URL
    assert settings.database_connect_timeout == 5


def test_defaults_to_local_with_ten_second_timeout(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", LOCAL_URL)

    settings = make()

    assert settings.environment is Environment.LOCAL
    assert settings.database_connect_timeout == 10


def test_reads_dotenv_file(tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text(f'DATABASE_URL="{LOCAL_URL}"\n')

    settings = Settings(_env_file=env_file)

    assert settings.database_url.get_secret_value() == LOCAL_URL


def test_environment_variable_overrides_dotenv(tmp_path, monkeypatch):
    env_file = tmp_path / ".env"
    env_file.write_text('DATABASE_URL="postgresql://root@dotenv:26257/db?sslmode=disable"\n')
    monkeypatch.setenv("DATABASE_URL", LOCAL_URL)

    settings = Settings(_env_file=env_file)

    assert settings.database_url.get_secret_value() == LOCAL_URL


def test_missing_database_url_fails_outside_test():
    with pytest.raises(ValidationError, match="DATABASE_URL is required"):
        make()


def test_missing_database_url_allowed_in_test_environment():
    assert make(environment="test").database_url is None


def test_rejects_non_postgres_url():
    with pytest.raises(ValidationError, match="must start with postgresql"):
        make(database_url="mysql://user@host/db")


def test_production_requires_secure_sslmode():
    with pytest.raises(ValidationError, match="sslmode"):
        make(environment="production", database_url=LOCAL_URL)


def test_production_accepts_verify_full():
    settings = make(environment="production", database_url=CLOUD_URL)

    assert settings.is_production


def test_secret_is_not_exposed_in_repr_or_str():
    settings = make(database_url=CLOUD_URL)

    assert "s3cret" not in repr(settings)
    assert "s3cret" not in str(settings)


def test_rejects_out_of_range_timeout():
    with pytest.raises(ValidationError):
        make(database_url=LOCAL_URL, database_connect_timeout=0)


def test_pool_retry_and_log_defaults():
    settings = make(database_url=LOCAL_URL)

    assert settings.database_pool_min_size == 1
    assert settings.database_pool_max_size == 5
    assert settings.database_pool_timeout == 10.0
    assert settings.database_max_retries == 3
    assert settings.log_level == "INFO"


def test_pool_retry_and_log_overrides_from_environment(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", LOCAL_URL)
    monkeypatch.setenv("DATABASE_POOL_MIN_SIZE", "2")
    monkeypatch.setenv("DATABASE_POOL_MAX_SIZE", "8")
    monkeypatch.setenv("DATABASE_POOL_TIMEOUT", "3.5")
    monkeypatch.setenv("DATABASE_MAX_RETRIES", "5")
    monkeypatch.setenv("LOG_LEVEL", "DEBUG")

    settings = make()

    assert (settings.database_pool_min_size, settings.database_pool_max_size) == (2, 8)
    assert settings.database_pool_timeout == 3.5
    assert settings.database_max_retries == 5
    assert settings.log_level == "DEBUG"


def test_rejects_min_pool_size_above_max():
    with pytest.raises(ValidationError, match="POOL_MIN_SIZE"):
        make(database_url=LOCAL_URL, database_pool_min_size=6, database_pool_max_size=5)


def test_rejects_invalid_log_level():
    with pytest.raises(ValidationError):
        make(database_url=LOCAL_URL, log_level="VERBOSE")


def test_zero_retries_is_allowed():
    assert make(database_url=LOCAL_URL, database_max_retries=0).database_max_retries == 0