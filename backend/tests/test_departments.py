from fastapi.testclient import TestClient


def test_create_and_get_department(client: TestClient, admin_headers: dict[str, str]) -> None:
    create_resp = client.post(
        "/api/v1/departments",
        json={"name": "Engineering", "description": "Core software engineering"},
        headers=admin_headers,
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["name"] == "Engineering"
    assert created["is_active"] is True

    get_resp = client.get(f"/api/v1/departments/{created['id']}", headers=admin_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == created["id"]


def test_duplicate_department_rejected(client: TestClient, admin_headers: dict[str, str]) -> None:
    client.post(
        "/api/v1/departments",
        json={"name": "Finance", "description": "Accounting"},
        headers=admin_headers,
    )
    dup_resp = client.post(
        "/api/v1/departments",
        json={"name": "finance", "description": "Duplicate"},
        headers=admin_headers,
    )
    assert dup_resp.status_code == 409


def test_update_department(client: TestClient, admin_headers: dict[str, str]) -> None:
    created = client.post(
        "/api/v1/departments",
        json={"name": "HR", "description": "Human Resources"},
        headers=admin_headers,
    ).json()

    update_resp = client.put(
        f"/api/v1/departments/{created['id']}",
        json={"name": "People Operations", "description": "HR & Talent"},
        headers=admin_headers,
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["name"] == "People Operations"


def test_list_departments_pagination_and_search(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    for name in ["Engineering", "Design", "Product", "Support"]:
        client.post("/api/v1/departments", json={"name": name}, headers=admin_headers)

    page_resp = client.get(
        "/api/v1/departments?page=1&limit=2&sort_by=name&sort_order=asc",
        headers=admin_headers,
    )
    assert page_resp.status_code == 200
    data = page_resp.json()
    assert data["total"] == 4
    assert data["pages"] == 2
    assert len(data["items"]) == 2
    assert data["items"][0]["name"] == "Design"

    search_resp = client.get(
        "/api/v1/departments?search=eng",
        headers=admin_headers,
    )
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["name"] == "Engineering"


def test_prevent_deactivating_department_with_active_employees(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    dept = client.post(
        "/api/v1/departments",
        json={"name": "Operations"},
        headers=admin_headers,
    ).json()

    emp = client.post(
        "/api/v1/employees",
        json={
            "employee_code": "EMP100",
            "first_name": "Anita",
            "last_name": "Verma",
            "email": "anita.verma@example.com",
            "phone": "+919876543210",
            "department_id": dept["id"],
            "designation": "Ops Lead",
            "joining_date": "2025-02-01",
            "employment_status": "active",
        },
        headers=admin_headers,
    ).json()

    # Deactivation must fail while an active employee is assigned
    conflict_resp = client.patch(
        f"/api/v1/departments/{dept['id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert conflict_resp.status_code == 409

    # Deactivate the employee first, then department deactivation succeeds
    client.patch(
        f"/api/v1/employees/{emp['id']}/status",
        json={"employment_status": "inactive"},
        headers=admin_headers,
    )
    ok_resp = client.patch(
        f"/api/v1/departments/{dept['id']}/status",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["is_active"] is False


def test_department_not_found(client: TestClient, admin_headers: dict[str, str]) -> None:
    resp = client.get("/api/v1/departments/99999", headers=admin_headers)
    assert resp.status_code == 404
