import secrets

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.domains.auth.models import User
from app.security import hash_password


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "database" in data


def test_login_success_and_me(
    client: TestClient,
    admin_user: User,
    admin_credentials: dict[str, str],
) -> None:
    login_resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": admin_credentials["email"],
            "password": admin_credentials["password"],
        },
    )
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    assert token_data["token_type"] == "bearer"
    assert token_data["access_token"]

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["email"] == admin_user.email
    assert me_data["role"] == "admin"
    assert "hashed_password" not in me_data


def test_login_invalid_credentials(
    client: TestClient,
    admin_user: User,
    admin_credentials: dict[str, str],
) -> None:
    resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": admin_credentials["email"],
            "password": "wrong-password-123",
        },
    )
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == 401


def test_protected_endpoints_require_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/departments").status_code == 401
    assert client.get("/api/v1/employees").status_code == 401


def test_logout_revokes_token(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    logout_resp = client.post("/api/v1/auth/logout", headers=admin_headers)
    assert logout_resp.status_code == 200
    assert logout_resp.json()["message"] == "Successfully logged out."

    me_resp = client.get("/api/v1/auth/me", headers=admin_headers)
    assert me_resp.status_code == 401


def test_non_admin_user_forbidden_on_admin_routes(
    client: TestClient,
    db_session: Session,
) -> None:
    raw_password = secrets.token_urlsafe(12)
    viewer = User(
        email="viewer@example.com",
        full_name="Viewer User",
        hashed_password=hash_password(raw_password),
        role="viewer",
        is_active=True,
    )
    db_session.add(viewer)
    db_session.commit()

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "viewer@example.com", "password": raw_password},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    resp = client.get(
        "/api/v1/departments",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 403
