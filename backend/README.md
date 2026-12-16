# EmployeeHub Backend (`backend/`)

FastAPI + SQLAlchemy 2.0 + PostgreSQL 14 backend for EmployeeHub.

---

## 1. Prerequisites

- **Python:** 3.10+ (verified on Python `3.10.12` with `venv`)
- **PostgreSQL:** 14+ running on port `5432`
- **System packages (Ubuntu):** `python3-venv`, `postgresql`

---

## 2. Virtual Environment & Dependencies

Create (if not already present) and activate the virtual environment, then install pinned dependencies from [requirements.txt](file:///home/mohammedfayizt/employee-management-system/backend/requirements.txt):

```bash
cd /home/mohammedfayizt/employee-management-system/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Key installed packages:
- `fastapi==0.162.5`, `uvicorn==0.54.0`
- `sqlalchemy==2.0.59`, `alembic==1.20.1`, `psycopg2-binary==2.9.13`
- `pydantic==2.14.4`, `pydantic-settings==2.15.0`
- `python-jose==3.5.0`, `pwdlib==0.3.1` (`argon2-cffi==25.1.0`)
- `pytest==9.2.0`, `httpx==0.29.0`

---

## 3. Environment Configuration

Copy [backend/.env.example](file:///home/mohammedfayizt/employee-management-system/backend/.env.example) to `backend/.env` and restrict file permissions:

```bash
cp .env.example .env
chmod 600 .env
```

### Environment Variables ([app/config.py](file:///home/mohammedfayizt/employee-management-system/backend/app/config.py))

| Variable | Required | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `SECRET_KEY` | Yes (for auth) | `""` | Signing key for HS256 JWT tokens (`openssl rand -hex 32`) |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `60` | JWT expiration lifetime in minutes |
| `APP_NAME` | No | `Employee Management System` | FastAPI OpenAPI title |
| `APP_VERSION` | No | `1.0.0` | FastAPI OpenAPI version |
| `ENVIRONMENT` | No | `development` | Environment label |
| `LOG_LEVEL` | No | `INFO` | Python logging level (`INFO`, `WARNING`, `DEBUG`, etc.) |
| `DATABASE_URL` | Yes* | `""` | Runtime PostgreSQL URL (`app_user`) |
| `MIGRATION_DATABASE_URL` | Yes (Alembic) | Falls back to `DATABASE_URL` | Migration PostgreSQL URL (`migration_user`) |
| `POSTGRES_HOST` / `PORT` / `DB` / `USER` / `PASSWORD` | Optional* | `""` / `5432` | Used via `URL.create()` only if `DATABASE_URL` is empty |

*\*Note: FastAPI can boot without `DATABASE_URL` for `/health` (`"database": "not_configured"`) and `/docs`, but all database-backed endpoints require it.*

---

## 4. PostgreSQL Database & Role Setup

> **Important:** PostgreSQL roles, `employee_db`, and permissions are **not** created automatically by FastAPI or Alembic. Database creation and schema migration are separate operations.

Database: `employee_db` (schema `public`, owned by `db_admin`).

| Role | Responsibility | Required Privileges |
| :--- | :--- | :--- |
| `db_admin` | Database owner / DBA | `LOGIN`, `CREATEDB`, owner of `employee_db`, `USAGE, CREATE` on `public` |
| `migration_user` | Alembic DDL migrations | `LOGIN`, `CONNECT` on `employee_db`, `USAGE, CREATE` on `public` |
| `app_user` | FastAPI runtime DML | `LOGIN`, `CONNECT` on `employee_db`, `USAGE` on `public`; `SELECT, INSERT, UPDATE, DELETE` on `users, departments, employees`; `USAGE, SELECT` on `*_id_seq` (no access to `alembic_version`) |
| `backup_user` | `pg_dump` backups | `LOGIN`, `CONNECT` on `employee_db`, `USAGE` on `public`; `SELECT` on all 4 tables and 3 sequences |

### Step 4A: Create Roles, Database, and Schema Privileges (Before First Migration)

Connect as the `postgres` superuser (`sudo -u postgres psql`) and run:

```sql
CREATE ROLE db_admin WITH LOGIN CREATEDB PASSWORD '<db_admin_password>';
CREATE ROLE migration_user WITH LOGIN PASSWORD '<migration_user_password>';
CREATE ROLE app_user WITH LOGIN PASSWORD '<app_user_password>';
CREATE ROLE backup_user WITH LOGIN PASSWORD '<backup_user_password>';

CREATE DATABASE employee_db OWNER db_admin;

\c employee_db

GRANT CONNECT ON DATABASE employee_db TO db_admin, migration_user, app_user, backup_user;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO app_user, backup_user;
GRANT USAGE, CREATE ON SCHEMA public TO migration_user, db_admin;
```

### Step 4B: Grant Table & Sequence Privileges (After Initial Alembic Migration)

After running `./venv/bin/alembic upgrade head` (which creates tables and sequences owned by `migration_user`), connect to `employee_db` as `migration_user` (or `postgres`) and run:

```sql
-- Runtime permissions for app_user
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE departments, users, employees TO app_user;
GRANT USAGE, SELECT ON SEQUENCE departments_id_seq, users_id_seq, employees_id_seq TO app_user;

ALTER DEFAULT PRIVILEGES FOR ROLE migration_user IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;

ALTER DEFAULT PRIVILEGES FOR ROLE migration_user IN SCHEMA public
GRANT USAGE, SELECT ON SEQUENCES TO app_user;

-- Read-only backup permissions for backup_user
GRANT SELECT ON TABLE departments, users, employees, alembic_version TO backup_user;
GRANT SELECT ON SEQUENCE departments_id_seq, users_id_seq, employees_id_seq TO backup_user;

ALTER DEFAULT PRIVILEGES FOR ROLE migration_user IN SCHEMA public
GRANT SELECT ON TABLES TO backup_user;

ALTER DEFAULT PRIVILEGES FOR ROLE migration_user IN SCHEMA public
GRANT SELECT ON SEQUENCES TO backup_user;
```

---

## 5. SQLAlchemy & Alembic Migration Workflow

- **SQLAlchemy Setup ([app/database.py](file:///home/mohammedfayizt/employee-management-system/backend/app/database.py)):** Uses `DeclarativeBase` (`Base`) with lazy `get_engine()` (`pool_pre_ping=True`) and `get_session_local()`. Models live in their domain modules (`domains/auth/models.py`, `domains/departments/models.py`, `domains/employees/models.py`).
- **Alembic Setup ([alembic/env.py](file:///home/mohammedfayizt/employee-management-system/backend/alembic/env.py)):** Imports `Base` and all three domain models, and reads `settings.migration_database_url` (`MIGRATION_DATABASE_URL`).

### Common Alembic Commands

```bash
cd /home/mohammedfayizt/employee-management-system/backend

# Check current applied revision
./venv/bin/alembic current

# Apply all pending migrations
./venv/bin/alembic upgrade head

# Generate a new migration after editing SQLAlchemy models
./venv/bin/alembic revision --autogenerate -m "describe_schema_change"

# Render SQL without executing against the database
./venv/bin/alembic upgrade head --sql
```

---

## 6. Initial Administrator Setup & Seeding

Create the initial administrator account using the CLI entrypoint in [app/domains/auth/service.py](file:///home/mohammedfayizt/employee-management-system/backend/app/domains/auth/service.py) (uses `DATABASE_URL` / `app_user` and hashes the password with Argon2):

```bash
cd /home/mohammedfayizt/employee-management-system/backend
./venv/bin/python3 -m app.domains.auth.service
```

- **Sample Data Seeding:** No standalone seed script is committed in the repository. Add departments and employees through the UI, Swagger (`/docs`), or an ad-hoc SQLAlchemy script.

---

## 7. Running the Backend Server & API Docs

Start FastAPI with Uvicorn on `127.0.0.1:8000`:

```bash
cd /home/mohammedfayizt/employee-management-system/backend
./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
```

*(For local development auto-reload, append `--reload`.)*

### Endpoints & Documentation URLs

- **Health:** `http://127.0.0.1:8000/health`
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON:** `http://127.0.0.1:8000/openapi.json`
- **API Base Prefix:** `/api/v1` (`/auth/*`, `/departments/*`, `/employees/*`)

---

## 8. Running Tests

Tests in `backend/tests/` use an isolated in-memory SQLite database (`tests/conftest.py`) with FastAPI dependency overrides and do **not** require or modify PostgreSQL:

```bash
cd /home/mohammedfayizt/employee-management-system/backend
./venv/bin/pytest -v
```

---

## 9. Troubleshooting

| Symptom | Likely Cause | Diagnostic / Fix |
| :--- | :--- | :--- |
| `FATAL: password authentication failed for user "app_user"` | Incorrect password or unescaped special characters (`@`, `:`, `/`) in `DATABASE_URL` | Verify `DATABASE_URL` in `backend/.env`; URL-encode special characters or use discrete `POSTGRES_*` variables |
| `permission denied for table ...` or `permission denied for sequence ...` | Tables were created by `migration_user` without granting DML/sequence privileges to `app_user` | Re-run the `GRANT` and `ALTER DEFAULT PRIVILEGES` SQL in Section 4 |
| `RuntimeError: SECRET_KEY environment variable is not configured.` | `SECRET_KEY` is missing or empty in `backend/.env` | Generate a secret (`openssl rand -hex 32`) and set `SECRET_KEY` in `backend/.env` |
| `Address already in use` on port `8000` | Another `uvicorn` process is already listening on `127.0.0.1:8000` | Check with `ss -tlnp \| grep 8000` or `pgrep -a uvicorn` |
| `EmailStr` validation error on `.test` domains | `email-validator` rejects reserved TLDs like `.test` | Use standard domains (e.g., `@example.com` or your organization domain) |
