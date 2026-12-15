import secrets
import sys
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

# Ensure backend/ is on sys.path when pytest runs from repository root or backend/.
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings
from app.database import Base, get_db
from app.domains.auth.models import User  # noqa: F401
from app.domains.auth.service import create_initial_admin
from app.domains.departments.models import Department  # noqa: F401
from app.domains.employees.models import Employee  # noqa: F401
from app.main import app
from app.security import _revoked_jtis

TEST_DATABASE_URL = "sqlite://"
test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(test_engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(autouse=True)
def _setup_test_environment() -> Generator[None, None, None]:
    original_secret = settings.SECRET_KEY
    settings.SECRET_KEY = secrets.token_urlsafe(32)
    _revoked_jtis.clear()
    Base.metadata.create_all(bind=test_engine)
    try:
        yield
    finally:
        Base.metadata.drop_all(bind=test_engine)
        app.dependency_overrides.clear()
        _revoked_jtis.clear()
        settings.SECRET_KEY = original_secret


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def admin_credentials() -> dict[str, str]:
    return {
        "email": "admin@example.com",
        "full_name": "System Admin",
        "password": secrets.token_urlsafe(16),
    }


@pytest.fixture
def admin_user(db_session: Session, admin_credentials: dict[str, str]) -> User:
    return create_initial_admin(
        db=db_session,
        email=admin_credentials["email"],
        full_name=admin_credentials["full_name"],
        password=admin_credentials["password"],
    )


@pytest.fixture
def admin_headers(
    client: TestClient,
    admin_user: User,
    admin_credentials: dict[str, str],
) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": admin_credentials["email"],
            "password": admin_credentials["password"],
        },
    )
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
