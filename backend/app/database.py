from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy 2.0 ORM models."""


_engine: Engine | None = None
_SessionLocal: sessionmaker[Session] | None = None


def get_engine() -> Engine:
    """Create or return the lazy SQLAlchemy engine."""
    global _engine
    if _engine is None:
        db_url = settings.sqlalchemy_database_url
        if not db_url:
            raise RuntimeError(
                "Database is not configured. Set DATABASE_URL or POSTGRES_* environment variables."
            )
        _engine = create_engine(db_url, pool_pre_ping=True)
    return _engine


def get_session_local() -> sessionmaker[Session]:
    """Create or return the lazy session factory."""
    global _SessionLocal
    if _SessionLocal is None:
        _SessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=get_engine(),
        )
    return _SessionLocal


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that provides a database session per request."""
    session_factory = get_session_local()
    db = session_factory()
    try:
        yield db
    finally:
        db.close()


def check_database_health() -> str:
    """Report database status without failing when PostgreSQL is not yet configured."""
    if not settings.sqlalchemy_database_url:
        return "not_configured"
    try:
        engine = get_engine()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected"
    except Exception:
        return "unavailable"
