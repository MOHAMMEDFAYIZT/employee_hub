from fastapi.testclient import TestClient


def _create_department(client: TestClient, headers: dict[str, str], name: str = "Engineering") -> int:
    resp = client.post("/api/v1/departments", json={"name": name}, headers=headers)
    assert resp.status_code == 201
    return resp.json()["id"]


def test_create_retrieve_and_update_employee(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    dept_id = _create_department(client, admin_headers)

    create_resp = client.post(
        "/api/v1/employees",
        json={
            "employee_code": "EMP001",
            "first_name": "Rahul",
            "last_name": "Nair",
            "email": "rahul.nair@example.com",
            "phone": "+919876500001",
            "department_id": dept_id,
            "designation": "Backend Engineer",
            "joining_date": "2025-01-10",
        },
        headers=admin_headers,
    )
    assert create_resp.status_code == 201
    emp = create_resp.json()
    assert emp["employee_code"] == "EMP001"
    assert emp["employment_status"] == "active"

    get_resp = client.get(f"/api/v1/employees/{emp['id']}", headers=admin_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["email"] == "rahul.nair@example.com"

    update_resp = client.put(
        f"/api/v1/employees/{emp['id']}",
        json={
            "employee_code": "EMP001",
            "first_name": "Rahul",
            "last_name": "Nair",
            "email": "rahul.nair@example.com",
            "phone": "+919876500002",
            "department_id": dept_id,
            "designation": "Senior Backend Engineer",
            "joining_date": "2025-01-10",
            "employment_status": "active",
        },
        headers=admin_headers,
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["designation"] == "Senior Backend Engineer"


def test_duplicate_employee_code_and_email(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    dept_id = _create_department(client, admin_headers)

    payload = {
        "employee_code": "EMP010",
        "first_name": "Meera",
        "last_name": "Menon",
        "email": "meera@example.com",
        "phone": "+919876500010",
        "department_id": dept_id,
        "designation": "QA Engineer",
        "joining_date": "2025-03-01",
    }
    assert client.post("/api/v1/employees", json=payload, headers=admin_headers).status_code == 201

    dup_code = {**payload, "email": "other@example.com"}
    assert client.post("/api/v1/employees", json=dup_code, headers=admin_headers).status_code == 409

    dup_email = {**payload, "employee_code": "EMP011"}
    assert client.post("/api/v1/employees", json=dup_email, headers=admin_headers).status_code == 409


def test_employee_status_change(client: TestClient, admin_headers: dict[str, str]) -> None:
    dept_id = _create_department(client, admin_headers)
    emp = client.post(
        "/api/v1/employees",
        json={
            "employee_code": "EMP020",
            "first_name": "Arjun",
            "last_name": "Das",
            "email": "arjun@example.com",
            "phone": "+919876500020",
            "department_id": dept_id,
            "designation": "DevOps Engineer",
            "joining_date": "2025-02-15",
        },
        headers=admin_headers,
    ).json()

    deactivate_resp = client.patch(
        f"/api/v1/employees/{emp['id']}/status",
        json={"employment_status": "inactive"},
        headers=admin_headers,
    )
    assert deactivate_resp.status_code == 200
    assert deactivate_resp.json()["employment_status"] == "inactive"

    activate_resp = client.patch(
        f"/api/v1/employees/{emp['id']}/status",
        json={"employment_status": "active"},
        headers=admin_headers,
    )
    assert activate_resp.status_code == 200
    assert activate_resp.json()["employment_status"] == "active"


def test_employee_pagination_filtering_search_and_sorting(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    eng_id = _create_department(client, admin_headers, "Engineering")
    hr_id = _create_department(client, admin_headers, "HR")

    employees = [
        {
            "employee_code": "EMP101",
            "first_name": "Rahul",
            "last_name": "Kapoor",
            "email": "rahul.k@example.com",
            "phone": "+919876511111",
            "department_id": eng_id,
            "designation": "Developer",
            "joining_date": "2025-01-05",
            "employment_status": "active",
        },
        {
            "employee_code": "EMP102",
            "first_name": "Priya",
            "last_name": "Rao",
            "email": "priya.r@example.com",
            "phone": "+919876511112",
            "department_id": eng_id,
            "designation": "Tech Lead",
            "joining_date": "2024-11-01",
            "employment_status": "inactive",
        },
        {
            "employee_code": "EMP103",
            "first_name": "Kiran",
            "last_name": "Bhat",
            "email": "kiran.b@example.com",
            "phone": "+919876511113",
            "department_id": hr_id,
            "designation": "HR Manager",
            "joining_date": "2024-09-15",
            "employment_status": "active",
        },
    ]
    for payload in employees:
        assert (
            client.post("/api/v1/employees", json=payload, headers=admin_headers).status_code
            == 201
        )

    filtered = client.get(
        f"/api/v1/employees?page=1&limit=10&department_id={eng_id}&status=active&search=rahul",
        headers=admin_headers,
    )
    assert filtered.status_code == 200
    data = filtered.json()
    assert data["total"] == 1
    assert data["items"][0]["employee_code"] == "EMP101"

    sorted_resp = client.get(
        "/api/v1/employees?page=1&limit=2&sort_by=joining_date&sort_order=asc",
        headers=admin_headers,
    )
    assert sorted_resp.status_code == 200
    sorted_data = sorted_resp.json()
    assert sorted_data["total"] == 3
    assert sorted_data["pages"] == 2
    assert sorted_data["items"][0]["employee_code"] == "EMP103"


def test_employee_invalid_input_and_missing_resources(
    client: TestClient, admin_headers: dict[str, str]
) -> None:
    assert client.get("/api/v1/employees/99999", headers=admin_headers).status_code == 404

    missing_dept_resp = client.post(
        "/api/v1/employees",
        json={
            "employee_code": "EMP999",
            "first_name": "Test",
            "last_name": "User",
            "email": "test.user@example.com",
            "phone": "+919876599999",
            "department_id": 99999,
            "designation": "Analyst",
            "joining_date": "2025-01-01",
        },
        headers=admin_headers,
    )
    assert missing_dept_resp.status_code == 404

    invalid_email_resp = client.post(
        "/api/v1/employees",
        json={
            "employee_code": "EMP998",
            "first_name": "Test",
            "last_name": "User",
            "email": "not-an-email",
            "phone": "+919876599998",
            "department_id": 1,
            "designation": "Analyst",
            "joining_date": "2025-01-01",
        },
        headers=admin_headers,
    )
    assert invalid_email_resp.status_code == 422
