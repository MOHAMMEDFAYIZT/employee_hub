# EmployeeHub Frontend (`frontend/`)

React 19 + TypeScript + Vite + Tailwind CSS v4 + shadcn/ui frontend for EmployeeHub.

---

## 1. Prerequisites

- **Node.js:** 20+ (verified on `v22.23.1`)
- **npm:** 10+ (verified on `10.9.8`)
- **Running Backend:** FastAPI server listening on `http://127.0.0.1:8000` (for API calls during development and preview)

---

## 2. Dependency Installation

```bash
cd /home/mohammedfayizt/employee-management-system/frontend
npm install
```

Key dependencies ([package.json](file:///home/mohammedfayizt/employee-management-system/frontend/package.json)):
- `react` (`^19.0.0`), `react-dom` (`^19.0.0`), `react-router-dom` (`^7.4.0`)
- `axios` (`^1.8.4`)
- `react-hook-form` (`^7.54.2`), `zod` (`^3.24.2`), `@hookform/resolvers` (`^5.0.1`)
- `lucide-react` (`^0.483.0`), `tailwindcss` (`^4.0.15`), `@tailwindcss/vite` (`^4.0.15`), `typescript` (`~5.8.2`), `vite` (`^6.2.0`)

---

## 3. Environment Configuration

Copy [frontend/.env.example](file:///home/mohammedfayizt/employee-management-system/frontend/.env.example) to `frontend/.env`:

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api/v1` | Base URL for Axios requests in [src/lib/apiClient.ts](file:///home/mohammedfayizt/employee-management-system/frontend/src/lib/apiClient.ts) |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:8000` | Target backend URL used by Vite's dev server proxy in [vite.config.ts](file:///home/mohammedfayizt/employee-management-system/frontend/vite.config.ts) |

---

## 4. Development Server & Vite Proxy

Start the Vite development server:

```bash
cd /home/mohammedfayizt/employee-management-system/frontend
npm run dev
```

- Serves the app at `http://localhost:5173`.
- **Vite Proxy ([vite.config.ts](file:///home/mohammedfayizt/employee-management-system/frontend/vite.config.ts)):**
  - `/api/*` → forwarded to `VITE_API_PROXY_TARGET` (`http://127.0.0.1:8000`)
  - `/health` → forwarded to `VITE_API_PROXY_TARGET` (`http://127.0.0.1:8000`)
- This makes browser API requests same-origin during development without requiring `CORSMiddleware` on FastAPI.

---

## 5. Production Build & Preview

Run TypeScript type checking and build the static bundle into `frontend/dist/`:

```bash
cd /home/mohammedfayizt/employee-management-system/frontend

# TypeScript typecheck only (runs `tsc -b`)
npm run typecheck

# Typecheck + Vite production build (runs `tsc -b && vite build`)
npm run build
```

- **Build output directory:** `frontend/dist/` (`index.html` and `assets/*`).
- **Local production preview:**

```bash
npm run preview
```

*(Note: `npm run preview` serves the built `dist/` bundle locally; in this project's local production-like setup, Nginx on port `80` serves `frontend/dist/` and proxies `/api/v1/` to `127.0.0.1:8000`.)*

---

## 6. Routing & API Integration

- **Routes ([src/routes/AppRoutes.tsx](file:///home/mohammedfayizt/employee-management-system/frontend/src/routes/AppRoutes.tsx)):**
  - `/login` — Public login page ([LoginPage.tsx](file:///home/mohammedfayizt/employee-management-system/frontend/src/features/auth/LoginPage.tsx))
  - `/employees` — Protected default landing page ([EmployeesPage.tsx](file:///home/mohammedfayizt/employee-management-system/frontend/src/features/employees/EmployeesPage.tsx))
  - `/departments` — Protected departments page ([DepartmentsPage.tsx](file:///home/mohammedfayizt/employee-management-system/frontend/src/features/departments/DepartmentsPage.tsx))
  - `*` — Redirects to `/employees` (which redirects to `/login` via `ProtectedRoute` if unauthenticated)
- **Authentication ([src/features/auth/AuthContext.tsx](file:///home/mohammedfayizt/employee-management-system/frontend/src/features/auth/AuthContext.tsx) & [src/lib/apiClient.ts](file:///home/mohammedfayizt/employee-management-system/frontend/src/lib/apiClient.ts)):**
  - Stores JWT in `localStorage` under `employeehub_access_token`.
  - Attaches `Authorization: Bearer <token>` on every Axios request.
  - Clears token and user state on `401` responses (except `/auth/login`) and on explicit logout (`POST /api/v1/auth/logout`).

---

## 7. Troubleshooting

| Symptom | Likely Cause | Diagnostic / Fix |
| :--- | :--- | :--- |
| API requests return `502` or `ECONNREFUSED` in `npm run dev` | FastAPI backend is not running on `127.0.0.1:8000` | Start FastAPI (`./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000`) and test `curl http://127.0.0.1:5173/health` |
| Page reload on `/employees` or `/departments` returns `404` under Nginx | Nginx missing SPA fallback (`try_files`) | Ensure `location / { try_files $uri $uri/ /index.html; }` is present in `/etc/nginx/sites-available/employeehub` |
| Nginx returns `403 Forbidden` or `500` serving `frontend/dist/` | `www-data` cannot traverse `/home/mohammedfayizt/` | Verify traverse permissions (`ls -ld /home/mohammedfayizt` and `getfacl /home/mohammedfayizt`) |
| `npm run typecheck` fails on `@/*` imports | Missing `tsconfig` path alias or stale cache | Check `tsconfig.app.json` `"paths": { "@/*": ["./src/*"] }` and re-run `npm run typecheck` |
