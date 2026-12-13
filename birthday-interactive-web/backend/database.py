"""Kết nối cơ sở dữ liệu (SQLAlchemy + SQLite/PostgreSQL)."""

import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_SQLITE_URL = f"sqlite:///{(BASE_DIR / 'birthday.db').as_posix()}"

DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_SQLITE_URL)

# SQLite cần thêm tham số check_same_thread cho FastAPI (đa luồng).
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    echo=os.getenv("SQL_ECHO", "0") == "1",
)

SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    """Lớp cơ sở cho toàn bộ model ORM."""


def get_db():
    """Dependency cung cấp session DB cho mỗi request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
