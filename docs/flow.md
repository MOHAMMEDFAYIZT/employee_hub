# EmployeeHub – Architecture & Request Flow

## 1. Project Overview

EmployeeHub is a three-tier web application.

It consists of:

1. **Frontend:** React + TypeScript
2. **Backend:** FastAPI
3. **Database:** PostgreSQL

Nginx serves the frontend and forwards API requests to the backend in the local production-like setup.

## 2. Overall Architecture

```mermaid
flowchart TD
    U[User / Browser]

    N[Nginx :80]
    F[React Frontend]
    B[FastAPI / Uvicorn :8000]
    D[(PostgreSQL)]

    U --> N
    N -->|Frontend requests| F
    N -->|/api/v1/*| B
    F -->|HTTP API requests| N
    B -->|SQLAlchemy| D
```

### Component responsibilities

| Component | Responsibility |
|---|---|
| React | Displays pages, handles user interactions and sends API requests. |
| Nginx | Serves frontend files and reverse-proxies API requests. |
| FastAPI | Handles API routing, authentication, authorization and business logic. |
| SQLAlchemy | Connects application code to PostgreSQL and executes database operations. |
| PostgreSQL | Stores application data. |
| Uvicorn | Runs the FastAPI application as an ASGI server. |

### Request routing

In the local production-like setup:

- `http://localhost/` → Nginx serves the React production build from `frontend/dist/`.
- `http://localhost/api/v1/...` → Nginx forwards the request to `127.0.0.1:8000`.

During development, Vite serves the frontend and its development proxy forwards API requests to FastAPI.

---

## 3. Complete Request Lifecycle

Let's understand what happens when an administrator opens the Employees page and requests the employee list.

```mermaid
sequenceDiagram
    participant U as Browser / React
    participant N as Nginx
    participant F as FastAPI
    participant A as Auth Dependencies
    participant S as Business Logic
    participant DB as PostgreSQL

    U->>U: Call listEmployees()
    U->>U: Axios attaches JWT token
    U->>N: GET /api/v1/employees
    N->>F: Proxy request to Uvicorn
    F->>A: Validate JWT and current user
    A->>DB: Load user
    DB-->>A: User details
    A->>A: Check admin permission
    A-->>F: Authorized user
    F->>S: Execute endpoint logic
    S->>DB: Query employees
    DB-->>S: Employee records
    S-->>F: Return result
    F-->>N: JSON response
    N-->>U: HTTP response
    U->>U: Update employee table
```

### Step 1: Frontend creates the request

The Employees page calls a function from:

`frontend/src/.../employeesApi.ts`

For example:

```typescript
listEmployees()
```

That function uses the shared Axios client defined in `apiClient.ts`.

The Axios client has:

```typescript
baseURL = "/api/v1"
```

It also has a request interceptor that reads the access token from browser `localStorage`:

```text
employeehub_access_token
```

If a token exists, it attaches it to the request:

```http
Authorization: Bearer <access_token>
```

### Step 2: Request reaches FastAPI

The request goes through the configured proxy:

- Nginx in the production-like setup.
- Vite proxy during development.

Nginx forwards API requests to:

```text
127.0.0.1:8000
```

Uvicorn receives the request and runs the FastAPI application.

FastAPI matches the URL and HTTP method to the appropriate route.

### Step 3: Authentication

Before a protected endpoint executes, its dependencies handle authentication.

In EmployeeHub, `get_current_user` is responsible for identifying the logged-in user.

The backend:

1. Extracts the Bearer token from the Authorization header.
2. Verifies the JWT signature.
3. Checks token expiration and relevant claims.
4. Checks whether the token's `jti` is in the revocation set.
5. Loads the user from PostgreSQL.
6. Checks whether the user is active.

If authentication fails, the request is rejected.

**Authentication answers: Who is making this request?**

### Step 4: Authorization

After identifying the user, the backend checks whether that user has permission to perform the requested operation.

For administrator-only operations, EmployeeHub uses `require_admin`.

It checks the user's role.

If the user is not an administrator, the backend rejects the request.

**Authorization answers: Is this user allowed to perform this operation?**

Authentication and authorization are different checks.

### Step 5: Business logic

Once the required dependencies pass, FastAPI executes the endpoint.

The endpoint handles the request and invokes the relevant application logic.

For example, an employee-list request retrieves employee records, while an employee-creation request performs the relevant validation and creation logic.

### Step 6: Database interaction

EmployeeHub uses SQLAlchemy 2.0 to communicate with PostgreSQL.

The database session is provided through `get_db()`.

The backend uses the runtime database account:

```text
app_user
```

This account has application-level DML permissions:

- SELECT
- INSERT
- UPDATE
- DELETE

It does not have permission to create objects in the public schema.

The database executes the query and returns the result to the application.

### Step 7: Response returns to frontend

FastAPI converts the result into a JSON HTTP response.

Examples of relevant status codes:

| Status | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 401 | Authentication required or invalid |
| 403 | User does not have permission |
| 404 | Resource not found |
| 409 | Conflict |
| 422 | Request validation failed |
| 500 | Internal server error |

The response travels back through Nginx to the browser.

React receives the response and updates the UI.

For example, the employee table displays the returned employee records.

If the response is `401`, the Axios response interceptor clears the stored token and redirects the user to the login page.

---

## 4. Authentication in EmployeeHub

EmployeeHub uses JWT-based authentication.

### Login flow

When a user submits their email and password:

1. Frontend sends `POST /api/v1/auth/login`.
2. Backend searches for the user using the normalized email.
3. The submitted password is verified against the stored Argon2 password hash.
4. Invalid credentials result in `401`.
5. Inactive users are rejected with `403`.
6. For a valid active user, the backend generates a JWT access token.
7. The token contains claims such as:
   - `sub`: User ID
   - `role`: User role
   - `exp`: Expiration time
   - `jti`: Unique token identifier
8. Backend returns the access token.
9. Frontend stores it in `localStorage`.
10. Frontend calls `/api/v1/auth/me` to retrieve the current user's details.

### Password security

Passwords are not stored as plain text.

EmployeeHub uses:

- Argon2 password hashing.
- `pwdlib` for password hashing and verification.

The backend verifies a submitted password against the stored hash rather than decrypting a stored password.

### JWT security

EmployeeHub uses:

- JWT access tokens.
- HS256 signing.
- `python-jose` for JWT handling.

A JWT is signed, not encrypted. Its payload can be decoded by someone who has the token, so sensitive information should not be stored inside it.

### Logout and token revocation

During logout:

1. Frontend sends `POST /api/v1/auth/logout`.
2. Backend identifies the token's `jti`.
3. The `jti` is added to the `_revoked_jtis` set.
4. Frontend removes the token from `localStorage` and clears the user state.

**Important implementation limitation:**

`_revoked_jtis` is stored in application memory.

This means:

- Restarting the backend clears the revocation set.
- Multiple Uvicorn worker processes do not automatically share it.
- Multiple backend instances do not automatically share it.

Therefore, this implementation uses JWT authentication with process-local in-memory token revocation. It is not a fully stateless JWT setup.

---

## 5. Database Migrations

EmployeeHub uses Alembic to manage database schema changes.

Migrations are separate from normal application requests.

### How it works

1. SQLAlchemy models define the application's database structure.
2. `Base.metadata` collects the registered models.
3. Alembic compares the model metadata with the existing database schema.
4. `alembic revision --autogenerate` generates a candidate migration.
5. The generated migration is stored in `alembic/versions/`.
6. `alembic upgrade head` applies the migration to PostgreSQL.

Generated migrations must be reviewed before applying them.

### Database account separation

EmployeeHub uses separate database accounts for different responsibilities.

| Database user | Responsibility |
|---|---|
| `app_user` | Runtime application queries and data modifications. |
| `migration_user` | Database schema changes through Alembic. |
| `backup_user` | Read-only access for database backups. |

This follows the principle of least privilege: each account receives only the permissions needed for its responsibility.

---

## 6. Important Things to Understand

| Concept | What it means in EmployeeHub |
|---|---|
| Frontend | React application running in the browser. |
| Reverse proxy | Nginx forwards API requests to FastAPI. |
| ASGI server | Uvicorn runs the FastAPI application. |
| API routing | FastAPI maps HTTP requests to endpoint functions. |
| Dependency injection | FastAPI executes dependencies such as `get_current_user`. |
| Authentication | Identifies the user through JWT validation. |
| Authorization | Checks whether the identified user has permission. |
| Business logic | Performs the actual application operation. |
| ORM | SQLAlchemy maps application objects to database operations. |
| Database | PostgreSQL stores persistent application data. |
| Migration | Alembic manages database schema changes. |

## 7. Final Mental Model

When a user performs an operation in EmployeeHub:

1. React creates an HTTP request.
2. Axios attaches the access token.
3. Nginx forwards the API request to FastAPI.
4. FastAPI identifies the matching endpoint.
5. Authentication verifies the user's identity.
6. Authorization checks the user's permissions.
7. Business logic executes.
8. SQLAlchemy communicates with PostgreSQL if database access is needed.
9. FastAPI returns an HTTP response.
10. React updates the user interface.

**The key idea:** A request is not simply frontend → backend → database. The backend must first route the request, enforce the required security checks, execute the application logic, interact with the database when necessary, and return an appropriate response.