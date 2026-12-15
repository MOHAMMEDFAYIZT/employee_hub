# EmployeeHub — Employee Management System

EmployeeHub is a full-stack Employee and Department Management System built for administrators to manage organizational departments, employee records, and employment statuses securely.

---

## 1. Main Features

- **Administrator Authentication**
  - JWT-based login (`POST /api/v1/auth/login`), logout with token revocation (`POST /api/v1/auth/logout`), and profile retrieval (`GET /api/v1/auth/me`).
  - Argon2 password hashing via `pwdlib` and protected application routes.
- **Employees Management**
  - Create, view, edit, search (by name, employee code, or email), filter (by department and `active`/`inactive` status), paginate, and activate/deactivate employees.
  - Enforces unique `employee_code` and `email` (`409 Conflict`) and valid active department references.
- **Departments Management**
  - Create, view, edit, search, paginate, and activate/deactivate departments.
  - Prevents deactivating a department while active employees are assigned to it (`409 Conflict`).
- **Health Monitoring**
  - `GET /health` reports application availability and PostgreSQL connectivity status.

---

## 2. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, Lucide React, React Router, Axios, React Hook Form, Zod |
| **Backend** | Python 3.10+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2.0, Alembic, `python-jose`, `pwdlib[argon2]`, Pytest, HTTPX |
| **Database** | PostgreSQL 14 (`psycopg2-binary`) |

---

## 3. Three-Tier Architecture

1. **Presentation Tier (`frontend/`):** React + TypeScript Single Page Application (SPA) served by Vite in development. Uses Axios to communicate with `/api/v1` via Vite's dev proxy and stores the JWT bearer token in `localStorage` (`employeehub_access_token`).
2. **Application Tier (`backend/`):** FastAPI REST API organized by domain (`auth`, `departments`, `employees`), separating HTTP routes, Pydantic schemas, and business logic services, with centralized configuration, security, and SQLAlchemy session management.
3. **Data Tier (PostgreSQL):** `employee_db` database storing `users`, `departments`, and `employees` tables, managed via SQLAlchemy 2.0 ORM models and Alembic schema migrations using least-privilege database roles.

---

## 4. Project Directory Structure

```text
employee-management-system/
├── README.md
├── docs/
├── backend/
│   ├── alembic/
│   │   ├── versions/
│   │   │   └── ca278fa5b8d3_initial_schema.py
│   │   ├── env.py
│   │   └── script.py.mako
│   ├── app/
│   │   ├── common/
│   │   │   └── dependencies.py
│   │   ├── domains/
│   │   │   ├── auth/
│   │   │   │   ├── models.py
│   │   │   │   ├── routes.py
│   │   │   │   ├── schemas.py
│   │   │   │   └── service.py
│   │   │   ├── departments/
│   │   │   │   ├── models.py
│   │   │   │   ├── routes.py
│   │   │   │   ├── schemas.py
│   │   │   │   └── service.py
│   │   │   └── employees/
│   │   │       ├── models.py
│   │   │       ├── routes.py
│   │   │       ├── schemas.py
│   │       │       └── service.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── main.py
│   │   └── security.py
│   ├── tests/
│   │   ├── conftest.py
│   │   ├── test_auth.py
│   │   ├── test_departments.py
│   │   └── test_employees.py
│   ├── alembic.ini
│   ├── main.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── common/          # BrandLogo, ConfirmDialog, DataTable, Pagination, SearchInput, StatusBadge, etc.
    │   │   ├── layout/          # AppLayout, Sidebar
    │   │   └── ui/              # shadcn/ui components
    │   ├── features/
    │   │   ├── auth/            # AuthContext, authApi, LoginPage
    │   │   ├── departments/     # departmentsApi, departmentSchema, DepartmentsPage, modals
    │   │   └── employees/       # employeesApi, employeeSchema, EmployeesPage, modals
    │   ├── lib/                 # apiClient, formatters, utils
    │   ├── routes/              # AppRoutes, ProtectedRoute
    │   ├── types/               # api, auth, department, employee TypeScript interfaces
    │   ├── App.tsx
    │   ├── index.css
    │   ├── main.tsx
    │   └── vite-env.d.ts
    ├── components.json
    ├── index.html
    ├── package.json
    ├── tsconfig.app.json
    ├── tsconfig.json
    ├── tsconfig.node.json
    └── vite.config.ts
```

---

## 5. Prerequisites

- **Python** 3.10+ (with `venv`)
- **Node.js** 20+ (verified with v22.23.1) and **npm**
- **PostgreSQL** 14+

---

## 6. PostgreSQL Configuration & Database Roles

The backend expects a PostgreSQL database (`employee_db`) with least-privilege role separation:

| Role | Responsibility | Privileges |
| :--- | :--- | :--- |
| `postgres` | PostgreSQL superuser | Cluster administration |
| `db_admin` | Project database owner | Owns `employee_db`; `USAGE, CREATE` on `public` |
| `migration_user` | Alembic schema migrations | `USAGE, CREATE` on `public`; owns tables & sequences created by Alembic |
| `app_user` | FastAPI runtime account | `USAGE` on `public`; `SELECT, INSERT, UPDATE, DELETE` on `users, departments, employees`; `USAGE, SELECT` on sequences (no access to `alembic_version`) |
| `backup_user` | Database backups (`pg_dump`) | `USAGE` on `public`; `SELECT` on all tables (including `alembic_version`) and sequences |

---

## 7. Environment Variables

Create `.env` files locally (both `backend/.env` and `frontend/.env` are ignored by `.gitignore` and must never be committed).

### Backend (`backend/.env`)

```ini
SECRET_KEY=<generate-a-long-random-secret-key>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
ENVIRONMENT=development
LOG_LEVEL=INFO

# Runtime connection (app_user)
DATABASE_URL=postgresql+psycopg2://app_user:<app_user_password>@localhost:5432/employee_db

# Migration connection (migration_user)
MIGRATION_DATABASE_URL=postgresql+psycopg2://migration_user:<migration_user_password>@localhost:5432/employee_db
```

*(Alternatively, `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` can be used in place of `DATABASE_URL`.)*

### Frontend (`frontend/.env`)

```ini
VITE_API_BASE_URL=/api/v1
VITE_API_PROXY_TARGET=http://127.0.0.1:8000
```

---

## 8. Local Development Setup & Startup

### Backend Setup & Run

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Start the FastAPI server:

```bash
./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
```

### Alembic Migrations

Alembic uses `MIGRATION_DATABASE_URL` (`migration_user`) configured in `backend/alembic/env.py`:

```bash
cd backend
./venv/bin/alembic current
./venv/bin/alembic upgrade head

# When generating future migrations after model changes:
./venv/bin/alembic revision --autogenerate -m "describe_change"
```

### Initial Administrator Account Setup

Create the initial administrator account interactively (uses `DATABASE_URL` / `app_user` and hashes the password with Argon2):

```bash
cd backend
./venv/bin/python3 -m app.domains.auth.service
```

Enter the administrator email, full name, and password when prompted (or pass `ADMIN_EMAIL`, `ADMIN_FULL_NAME`, and `ADMIN_PASSWORD` via environment variables).

### Frontend Setup & Run

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/health` requests to `http://127.0.0.1:8000`.

---

## 9. API Documentation (Swagger)

When the backend is running on port `8000`:

- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON:** `http://127.0.0.1:8000/openapi.json`

---

## 10. Sample Data Seeding

No standalone seed script is committed in the repository. After creating the initial administrator account, you can add departments and employees directly through the EmployeeHub UI or Swagger (`/docs`).

---

## 11. Testing & Build Commands

### Backend Tests (Isolated In-Memory SQLite)

```bash
cd backend
./venv/bin/pytest -v
```

### Frontend Type Checking & Production Build

```bash
cd frontend
npm run typecheck
npm run build
```

---

## 12. Current Limitations

- **Mobile responsiveness:** The UI includes a collapsible mobile navigation drawer, but data tables and modal layouts are primarily designed for desktop screens and are not yet fully mobile-responsive.
- **CORS configuration:** `CORSMiddleware` is not configured in `backend/app/main.py`; local development relies on the Vite proxy (`/api` and `/health`). Separate-origin deployments will require enabling CORS or a reverse proxy.
- **In-memory token revocation:** `POST /api/v1/auth/logout` revokes JWT IDs (`jti`) in an in-memory Python `set`, which is suitable for single-process development only (multi-worker deployments require a shared store such as Redis or PostgreSQL).
- **Soft deactivation only:** Permanent `DELETE` endpoints are intentionally not implemented for employees or departments; records are activated/deactivated via `PATCH .../status`.
- **No committed seed script:** Initial sample data must be added manually or via ad-hoc scripts.
