"""Test chạy trên một database Postgres riêng (tinhoc_test), dựng bằng migration thật.

Chạy: xem backend/README.md (docker compose run … pytest).
"""
import os

import psycopg
import pytest

TEST_DB = 'tinhoc_test'


def _admin_conninfo() -> str:
    pw = os.environ.get('DB_PASSWORD') or open(os.environ['DB_PASSWORD_FILE']).read().strip()
    host = os.environ.get('DB_HOST', 'postgres')
    user = os.environ.get('DB_USER', 'tinhoc')
    return f'host={host} user={user} password={pw} dbname=postgres', pw, host, user


conninfo, _pw, _host, _user = _admin_conninfo()
os.environ['DATABASE_URL'] = f'postgresql+psycopg://{_user}:{_pw}@{_host}:5432/{TEST_DB}'


@pytest.fixture(scope='session', autouse=True)
def _database():
    with psycopg.connect(conninfo, autocommit=True) as conn:
        conn.execute(f'DROP DATABASE IF EXISTS {TEST_DB} WITH (FORCE)')
        conn.execute(f'CREATE DATABASE {TEST_DB}')

    from alembic import command
    from alembic.config import Config

    command.upgrade(Config('alembic.ini'), 'head')
    yield
    from app.db import engine

    engine.dispose()
    with psycopg.connect(conninfo, autocommit=True) as conn:
        conn.execute(f'DROP DATABASE IF EXISTS {TEST_DB} WITH (FORCE)')


@pytest.fixture
def db():
    from app.db import SessionLocal

    with SessionLocal() as session:
        yield session
        session.rollback()
