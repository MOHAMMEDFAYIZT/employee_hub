# EmployeeHub — Employee Management System

EmployeeHub is a three-tier Employee and Department Management System built for administrators to manage organizational departments, employee records, and active/inactive statuses.

---

## Documentation Index

- **[Architecture & Request Flows](file:///home/mohammedfayizt/employee-management-system/docs/architecture.md)** — Mermaid diagrams for system architecture, request lifecycle, authentication, and Alembic migrations.
- **[Backend Guide](file:///home/mohammedfayizt/employee-management-system/backend/README.md)** — Python `venv`, PostgreSQL roles/grants, Alembic migrations, FastAPI startup, and Pytest.
- **[Frontend Guide](file:///home/mohammedfayizt/employee-management-system/frontend/README.md)** — Node.js/npm setup, Vite dev proxy, TypeScript checks, Tailwind/shadcn/ui, and production build.

---

## 1. Technology Stack (Verified Versions)

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React `19.0.0`, TypeScript `~5.8.2`, Vite `6.4.6` (`^6.2.0`), Tailwind CSS `^4.0.15`, shadcn/ui, Lucide React `^0.483.0`, React Router `^7.4.0`, Axios `^1.8.4`, React Hook Form `^7.54.2`, Zod `^3.24.2` |
| **Backend** | Python `3.10.12`, FastAPI `0.162.5`, Uvicorn `0.54.0`, Pydantic `2.14.4`, SQLAlchemy `2.0.59`, Alembic `1.20.1`, `psycopg2-binary` `2.9.13`, `python-jose` `3.5.0`, `pwdlib` `0.3.1` (`argon2-cffi` `25.1.0`), Pytest `9.2.0`, HTTPX `0.29.0` |
| **Database** | PostgreSQL 14 (`employee_db`) |
| **Web Server (Local Prod-Like)** | Nginx `1.18.0` (Ubuntu) |

---

## 2. Repository Structure

```text
employee-management-system/
├── README.md
├── docs/
│   └── architecture.md          # Mermaid architecture, request, auth, and migration diagrams
├── backend/
│   ├── alembic/                 # Alembic env.py, script.py.mako, versions/
│   ├── app/
│   │   ├── common/              # Shared auth dependencies (get_current_user, require_admin)
│   │   ├── domains/             # auth/, departments/, employees/ (models, schemas, service, routes)
│   │   ├── config.py            # Pydantic Settings (.env)
│   │   ├── database.py          # SQLAlchemy 2.0 Base, lazy engine, SessionLocal, get_db
│   │   ├── main.py              # FastAPI app, exception handlers, /health, /api/v1 routers
│   │   └── security.py          # Argon2 hashing, HS256 JWT, in-memory token revocation
│   ├── tests/                   # Isolated in-memory SQLite pytest suite
│   ├── .env.example             # Backend env template
│   ├── alembic.ini
│   ├── main.py                  # Uvicorn entrypoint (re-exports app)
│   ├── README.md
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/          # common/, layout/, ui/ (shadcn/ui)
    │   ├── features/            # auth/, departments/, employees/
    │   ├── lib/                 # apiClient.ts, formatters.ts, utils.ts
    │   ├── routes/              # AppRoutes.tsx, ProtectedRoute.tsx
    │   ├── types/               # TypeScript API/domain interfaces
    │   ├── App.tsx
    │   └── main.tsx
    ├── .env.example             # Frontend env template
    ├── components.json
    ├── package.json
    ├── README.md
    ├── tsconfig.json
    └── vite.config.ts
```

---

## 3. System Architecture & Request Lifecycle

See [docs/architecture.md](file:///home/mohammedfayizt/employee-management-system/docs/architecture.md) for the full Mermaid diagrams.

- **Frontend Serving Path:** In local production-like mode, Nginx (`:80`) serves the static bundle from `frontend/dist/` using `try_files $uri $uri/ /index.html;` for client-side React Router paths (`/login`, `/employees`, `/departments`).
- **API Request Path:** React calls `/api/v1/...` via Axios (`src/lib/apiClient.ts`), which attaches `Authorization: Bearer <token>` from `localStorage`. In development, Vite (`:5173`) proxies `/api` and `/health` to `127.0.0.1:8000`; in local production-like mode, Nginx (`:80`) proxies `/api/v1/` to `127.0.0.1:8000`.
- **Backend Processing:** FastAPI validates the JWT and admin role (`require_admin`), executes domain service logic (`app/domains/*/service.py`), queries PostgreSQL (`employee_db`) via SQLAlchemy 2.0 (`app_user`), and returns JSON responses or structured error objects (`{ error: { code, message, details? } }`).

---

## 4. API Endpoints (`/api/v1`)

| Domain | Method & Path | Purpose | Auth |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /health` | App availability & PostgreSQL status | Public |
| **Auth** | `POST /api/v1/auth/login` | Validate credentials, return HS256 JWT | Public |
| **Auth** | `POST /api/v1/auth/logout` | Revoke current JWT `jti` in memory | Bearer |
| **Auth** | `GET /api/v1/auth/me` | Return current user profile | Bearer |
| **Departments** | `POST /api/v1/departments` | Create department (`201` / `409` duplicate) | Admin |
| **Departments** | `GET /api/v1/departments` | Paginated list, search, filter, sort | Admin |
| **Departments** | `GET /api/v1/departments/{department_id}` | Retrieve single department (`404` if missing) | Admin |
| **Departments** | `PUT /api/v1/departments/{department_id}` | Update name/description (`409` duplicate) | Admin |
| **Departments** | `PATCH /api/v1/departments/{department_id}/status` | Activate/deactivate (`409` if active employees exist) | Admin |
| **Employees** | `POST /api/v1/employees` | Create employee (`201` / `409` dup code/email / `400` inactive dept) | Admin |
| **Employees** | `GET /api/v1/employees` | Paginated list, `department_id`, `status`, `search`, sort | Admin |
| **Employees** | `GET /api/v1/employees/{employee_id}` | Retrieve single employee (`404` if missing) | Admin |
| **Employees** | `PUT /api/v1/employees/{employee_id}` | Update employee details | Admin |
| **Employees** | `PATCH /api/v1/employees/{employee_id}/status` | Activate/deactivate (`"active"` / `"inactive"`) | Admin |

Interactive Swagger UI is available at `http://127.0.0.1:8000/docs` when Uvicorn is running.

---

## 5. Authentication & Database Architecture

- **Authentication:** Passwords are hashed with Argon2 (`pwdlib`). Login issues a signed HS256 JWT (`sub`, `role`, `iat`, `exp`, `jti`) stored in `localStorage` (`employeehub_access_token`). Logout revokes the `jti` on the backend and clears `localStorage` on the frontend.
- **Database & Migrations:** PostgreSQL `employee_db` separates `app_user` (DML on `users`, `departments`, `employees`), `migration_user` (Alembic DDL via `MIGRATION_DATABASE_URL`), and `backup_user` (read-only `SELECT` for `pg_dump`). Migrations are run explicitly via `./venv/bin/alembic upgrade head`, never automatically on FastAPI startup.

---

## 6. Environments: Development vs. Local Production-Like vs. Production

### A. Development Mode (Vite + Uvicorn)

1. Configure `backend/.env` from `backend/.env.example` and `frontend/.env` from `frontend/.env.example`.
2. Run Alembic migrations and create the initial admin user (see [backend/README.md](file:///home/mohammedfayizt/employee-management-system/backend/README.md)):
   ```bash
   cd backend
   ./venv/bin/alembic upgrade head
   ./venv/bin/python3 -m app.domains.auth.service
   ```
3. Start FastAPI (`127.0.0.1:8000`):
   ```bash
   cd backend
   ./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
   ```
4. Start Vite (`localhost:5173`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### B. Local Production-Like Setup (Nginx + React `dist/` + Uvicorn)

The local Ubuntu machine is configured with **Nginx 1.18.0** serving the built React bundle on port `80`.

> **Note:** The Nginx site configuration (`/etc/nginx/sites-available/employeehub`) exists on the local Ubuntu host and is **not** stored inside this repository.

- **Nginx site config (`/etc/nginx/sites-available/employeehub`, symlinked in `/etc/nginx/sites-enabled/employeehub`):**
  ```nginx
  server {
      listen 80;
      server_name localhost;

      root /home/mohammedfayizt/employee-management-system/frontend/dist;
      index index.html;

      location / {
          try_files $uri $uri/ /index.html;
      }

      location /api/v1/ {
          proxy_pass http://127.0.0.1:8000;
          proxy_set_header Host $host;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
      }
  }
  ```
  *(Using `proxy_pass http://127.0.0.1:8000;` without a trailing URI path preserves the full `/api/v1/...` prefix when forwarding to FastAPI.)*
- **Build frontend before serving:**
  ```bash
  cd frontend
  npm run build
  ```
- **Filesystem permissions:** Nginx (`www-data`) requires execute/traverse permission on parent directories (`/home/mohammedfayizt` uses a POSIX ACL `drwxr-x---+`) and read access to `frontend/dist/`.
- **Validate and reload Nginx:**
  ```bash
  sudo nginx -t
  sudo systemctl reload nginx
  ```
- **Start FastAPI manually** (no systemd unit is currently configured for Uvicorn):
  ```bash
  cd backend
  ./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
  ```
- **Logs:** Nginx logs are at `/var/log/nginx/access.log` and `/var/log/nginx/error.log`; Uvicorn logs to stdout/stderr where started.

### C. Actual Production Deployment

A full production deployment is **not yet implemented**. There is currently no `systemd` service for Uvicorn, no HTTPS/TLS termination, no multi-worker shared token revocation store (Redis/DB), and no CI/CD pipeline.

---

## 7. Testing & Build Verification

```bash
# Backend isolated SQLite test suite (17 tests)
cd backend && ./venv/bin/pytest -v

# Frontend TypeScript check and production build
cd frontend && npm run typecheck && npm run build
```

---

## 8. Troubleshooting & Current Limitations

- **502 Bad Gateway under Nginx (`http://localhost/api/v1/...`):** FastAPI is not running on `127.0.0.1:8000`. Start Uvicorn and check `curl http://127.0.0.1:8000/health`.
- **403 / 500 serving `frontend/dist/` under Nginx:** `www-data` lacks traverse permission on `/home/mohammedfayizt` or read permission on `frontend/dist/`. Inspect `/var/log/nginx/error.log` and `getfacl /home/mohammedfayizt`.
- **`http://localhost/health` returns React `index.html` under Nginx:** Expected — `/etc/nginx/sites-available/employeehub` only proxies `/api/v1/`, not `/health`. Query `http://127.0.0.1:8000/health` directly (or `http://localhost:5173/health` in Vite dev mode).
- **Current limitations:**
  - The UI is not yet fully mobile-responsive across all table and modal interactions.
  - Token revocation on logout uses an in-memory set (single Uvicorn worker only).
  - `CORSMiddleware` is not enabled on FastAPI; browser access relies on Vite's dev proxy or Nginx's `/api/v1/` reverse proxy.
  - Permanent `DELETE` endpoints are intentionally omitted in favor of `PATCH .../status`.
  - No standalone seed script is committed in the repository.
