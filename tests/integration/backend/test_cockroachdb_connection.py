import os

import psycopg
import pytest
from dotenv import load_dotenv

load_dotenv()

def test_cockroachdb_cloud_connection():
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        pytest.skip("Set DATABASE_URL to check the CockroachDB Cloud connection")

    with psycopg.connect(database_url, connect_timeout=10) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            assert cursor.fetchone() == (1,)