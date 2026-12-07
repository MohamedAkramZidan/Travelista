
import os

import psycopg
import pytest
from dotenv import load_dotenv

load_dotenv()


@pytest.mark.integration
def test_cockroachdb_connection():
    database_url = os.getenv("DATABASE_URL")

    assert database_url, "DATABASE_URL not found in .env"

    with psycopg.connect(database_url, connect_timeout=10) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    current_database(),
                    current_user,
                    version()
                """
            )

            result = cur.fetchone()

    assert result is not None
    database, user, version = result

    assert database == "travelsta"
    assert user
    assert "CockroachDB" in version

    print("\nConnection successful!")
    print("Database:", database)
    print("User:", user)
    print("Version:", version)
