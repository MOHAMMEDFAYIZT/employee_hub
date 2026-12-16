# EmployeeHub Architecture & Request Flows

This document describes the implemented architecture, HTTP request lifecycle, authentication and authorization mechanisms, and database migration workflow of EmployeeHub.

It distinguishes between the development environment (Vite proxy) and local production-like environment (Nginx reverse proxy).

---

# A. Complete System Architecture

EmployeeHub follows a three-tier architecture.

### 1. Presentation Tier

**Location:** `frontend/`

Technologies:
- React 19
- TypeScript
- Vite
- React Router
- Axios

Responsibilities:
- Render the user interface.
- Handle user interactions.
- Maintain frontend application state.
- Send HTTP requests to the backend.
- Store the access token in browser localStorage.
- Process API responses and update the UI.

### 2. Application Tier

**Location:** `backend/`

Technologies:
- Python
- FastAPI
- Uvicorn
- SQLAlchemy 2.0
- Pydantic
- python-jose
- pwdlib with Argon2

Domain organization:
- `domains/auth`
- `domains/departments`
- `domains/employees`

Responsibilities:
- Handle HTTP requests.
- Authenticate users.
- Authorize operations.
- Validate incoming data.
- Execute business logic.
- Interact with PostgreSQL.
- Generate HTTP responses.

### 3. Data Tier

**Database:** PostgreSQL 14  
**Database name:** `employee_db`

Database roles:

| Role | Responsibility |
|---|---|
| `app_user` | Runtime application DML operations |
| `migration_user` | Database schema migrations (DDL) |
| `backup_user` | Read-only database access for backups |

The application runtime and database schema management use separate database credentials.

### 4. Web Server / Reverse Proxy

**Nginx:** Port 80

In local production-like mode, Nginx handles two different types of requests:

- `/` — Serves the React production build from `frontend/dist/`.
- `/api/v1/` — Proxies API requests to FastAPI at `127.0.0.1:8000`.

Nginx does not execute React. It serves the static files, and the browser executes the React application.

### Architecture Diagram

```mermaid
flowchart TB
    Browser["Browser"]

    subgraph Edge["Nginx :80"]
        Static["Static File Serving<br/>location /"]
        Proxy["API Reverse Proxy<br/>location /api/v1/"]
    end

    subgraph Frontend["Presentation Tier"]
        React["React 19 + TypeScript<br/>React Router + Axios"]
        Storage["Browser localStorage<br/>employeehub_access_token"]
    end

    subgraph Backend["Application Tier"]
        Uvicorn["Uvicorn ASGI Server :8000"]
        Main["FastAPI app/main.py"]
        Middleware["Middleware & Exception Handlers"]
        Routes["Domain API Routers"]
        Dependencies["common/dependencies.py<br/>get_current_user / require_admin"]
        Security["app/security.py<br/>Argon2 / JWT / Revocation"]
        Services["Domain Services"]
        ORM["SQLAlchemy 2.0<br/>Engine / SessionLocal"]
    end

    subgraph Database["PostgreSQL 14 :5432"]
        Users[("users")]
        Departments[("departments")]
        Employees[("employees")]
        Alembic[("alembic_version")]
    end

    subgraph Migration["Schema Management"]
        AlembicCLI["Alembic CLI"]
        MigrationEnv["alembic/env.py"]
        MigrationVersions["alembic/versions/"]
    end

    Browser --> Static
    Static -->|"HTML / JS / CSS"| Browser
    Browser --> React
    React <--> Storage

    Browser -->|"HTTP API requests"| Proxy
    Proxy --> Uvicorn
    Uvicorn --> Main
    Main --> Middleware
    Middleware --> Routes

    Routes --> Dependencies
    Dependencies --> Security
    Dependencies --> ORM
    Routes --> Services
    Services --> ORM
    ORM --> Users
    ORM --> Departments
    ORM --> Employees

    AlembicCLI --> MigrationEnv
    MigrationEnv --> MigrationVersions
    MigrationVersions -->|"DDL using migration_user"| Alembic
    MigrationVersions -->|"Schema changes"| Users
    MigrationVersions -->|"Schema changes"| Departments
    MigrationVersions -->|"Schema changes"| Employees

    ORM -.->|"Runtime DML using app_user"| Database
```

---

# B. Complete HTTP Request Lifecycle

Consider an administrator requesting the employee list.

The request travels through multiple layers before the employee data reaches the browser.

### 1. User Interaction

The administrator opens the Employees page.

React executes the corresponding page logic, which calls the employee API function.

Example:

```typescript
listEmployees()
```

### 2. Feature API Layer

The feature-specific API module handles the employee-related API call.

Example:

```typescript
apiClient.get("/employees")
```

The Axios instance has the base URL:

```text
/api/v1
```

Therefore, the resulting request URL is:

```text
/api/v1/employees
```

### 3. Axios Request Interceptor

Before sending the request, the Axios request interceptor reads:

```javascript
localStorage.getItem("employeehub_access_token")
```

If a token exists, the interceptor attaches it:

```http
Authorization: Bearer <access_token>
```

This allows protected API endpoints to identify the requesting user.

### 4. Request Routing

The request reaches the configured proxy.

There are two possible environments.

**Development mode:**

```text
Browser
   |
   v
Vite :5173
   |
   | Proxy /api/*
   v
FastAPI :8000
```

**Local production-like mode:**

```text
Browser
   |
   v
Nginx :80
   |
   | Proxy /api/v1/*
   v
FastAPI :8000
```

The Vite development proxy and Nginx reverse proxy serve similar routing purposes, but they are different components.

### 5. Uvicorn and ASGI

Uvicorn receives the HTTP request.

Uvicorn is an ASGI server.

ASGI stands for Asynchronous Server Gateway Interface.

It defines how an asynchronous Python application communicates with its server.

Uvicorn constructs the ASGI request scope and invokes the FastAPI application.

Conceptually:

```python
await app(scope, receive, send)
```

### 6. FastAPI Processing

FastAPI processes the incoming request through its middleware stack.

The framework then matches the HTTP method and URL against registered routes.

For example:

```text
GET /api/v1/employees
```

The corresponding endpoint is selected.

FastAPI resolves the endpoint's dependencies and validates request parameters and data.

### 7. Authentication and Authorization

Protected employee endpoints use dependencies such as:

```python
get_current_user
require_admin
```

These dependencies handle user identity verification and access control.

The authentication process includes:

1. Extracting the Bearer token.
2. Verifying the JWT signature.
3. Checking relevant token claims, including expiration.
4. Checking the token's revocation status.
5. Loading the corresponding user from PostgreSQL.
6. Checking whether the user is active.
7. Checking the required role or permission.

If authentication or authorization fails, endpoint execution is rejected.

### 8. Business Logic

After the required checks succeed, the endpoint calls the appropriate domain service.

Examples:

- Listing employees.
- Creating an employee.
- Updating employee information.
- Deleting an employee.

The service layer contains the relevant application operations and validation.

### 9. Database Interaction

The service interacts with PostgreSQL through SQLAlchemy.

The database session is provided through the application's database dependency.

The runtime database connection uses:

```text
app_user
```

This role has the required application DML permissions but does not have general schema-management privileges.

SQLAlchemy translates ORM operations into SQL and communicates with PostgreSQL.

PostgreSQL executes the query and returns the results.

For write operations, the application commits or rolls back transactions as appropriate.

### 10. Response Generation

The service returns the result to the endpoint.

FastAPI prepares the response using the appropriate response schema and serialization.

For example:

```http
HTTP/1.1 200 OK
Content-Type: application/json
```

The response travels back through Uvicorn and the proxy.

### 11. Frontend Response Handling

Axios receives the response.

- Successful responses are returned to the calling feature API.
- Errors are handled by the configured response interceptor.
- A 401 response triggers the configured token-clearing and login-redirect behavior.

React updates its state and renders the resulting employee information.

### Complete Request Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant UI as React Page
    participant API as employeesApi.ts
    participant Axios as apiClient.ts
    participant Proxy as Vite / Nginx
    participant Server as Uvicorn
    participant FastAPI
    participant Auth as Authentication Dependencies
    participant Service as Domain Service
    participant DB as PostgreSQL

    Admin->>UI: Opens Employees page
    UI->>API: listEmployees()
    API->>Axios: GET /employees
    Axios->>Axios: Read access token
    Axios->>Proxy: GET /api/v1/employees + Bearer JWT

    alt Development
        Proxy->>Server: Vite proxy forwards request
    else Production-like
        Proxy->>Server: Nginx reverse proxy forwards request
    end

    Server->>FastAPI: ASGI application invocation
    FastAPI->>FastAPI: Middleware and route processing
    FastAPI->>Auth: Resolve authentication dependencies

    Auth->>Auth: Verify JWT and revocation status
    Auth->>DB: Load current user
    DB-->>Auth: User record
    Auth->>Auth: Check active status and permissions

    Auth-->>FastAPI: Authenticated and authorized user
    FastAPI->>Service: Execute employee operation
    Service->>DB: Execute SQL through SQLAlchemy
    DB-->>Service: Query results
    Service-->>FastAPI: Return application data

    FastAPI-->>Server: Serialized HTTP response
    Server-->>Proxy: HTTP response
    Proxy-->>Axios: HTTP response
    Axios-->>API: Resolve response
    API-->>UI: Employee data
    UI-->>Admin: Render employee list
```

---

# C. Authentication and Authorization Flow

EmployeeHub uses:

- Argon2 password hashing through pwdlib.
- HS256-signed JWT access tokens through python-jose.
- JWT token revocation using an in-memory `_revoked_jtis` set.
- Browser localStorage for access token storage.
- No refresh-token mechanism.
- No cookie-based authentication.

## 1. Login Request

The administrator enters an email and password.

The frontend sends:

```http
POST /api/v1/auth/login
Content-Type: application/json
```

Request body:

```json
{
    "email": "admin@example.com",
    "password": "password"
}
```

## 2. User Lookup

The backend normalizes the email according to its login implementation and queries PostgreSQL.

Conceptually:

```sql
SELECT *
FROM users
WHERE email = 'admin@example.com';
```

The database returns the user record, including the stored password hash, role and account status.

## 3. Password Verification

The backend verifies the submitted password against the stored Argon2 hash.

Important distinction:

- Password hashing is one-way.
- The backend does not decrypt the stored password.
- It verifies whether the submitted password matches the stored hash.

If credentials are incorrect, authentication fails.

If the account is inactive, the login is rejected.

## 4. JWT Generation

For a valid active user, the backend generates a JWT access token.

The token contains claims such as:

| Claim | Purpose |
|---|---|
| `sub` | User identifier |
| `exp` | Expiration time |
| `iat` | Issued-at time |
| `jti` | Unique token identifier |
| `role` | Role information, if included |

The JWT has three components:

```text
HEADER.PAYLOAD.SIGNATURE
```

With HS256:

- Header specifies the signing algorithm.
- Payload contains claims.
- Signature is generated using the configured secret key.

The signature allows the backend to detect token modification.

JWT payloads are encoded, not encrypted. Sensitive information must not be stored in them.

## 5. Token Storage

The backend returns:

```json
{
    "access_token": "<signed-jwt>",
    "token_type": "bearer"
}
```

The frontend stores the access token in:

```text
localStorage["employeehub_access_token"]
```

Subsequent API requests attach the token through the Axios request interceptor.

## 6. Authenticated User Retrieval

After login, the frontend calls:

```http
GET /api/v1/auth/me
Authorization: Bearer <access_token>
```

The backend verifies the token, checks revocation and loads the current user.

The user information is returned to the frontend.

The frontend can then establish the authenticated application state and navigate to the employee page.

## 7. Protected Endpoint Authentication

For a protected endpoint, the authentication dependency performs the relevant checks.

Conceptually:

```text
Incoming API Request
        |
        v
Extract Bearer Token
        |
        v
Verify JWT Signature
        |
        v
Check Expiration and Claims
        |
        v
Check jti Revocation
        |
        v
Load User from PostgreSQL
        |
        v
Check Account Status
        |
        v
Return Authenticated User
```

Authorization then checks whether the authenticated user has the necessary role or permissions.

For example:

```text
Authenticated User
        |
        v
Is user an administrator?
        |
     /     \
   Yes      No
    |        |
    v        v
 Continue   HTTP 403
```

Authentication and authorization are separate responsibilities.

## 8. Logout and Token Revocation

When the administrator clicks Logout:

```http
POST /api/v1/auth/logout
Authorization: Bearer <access_token>
```

The backend obtains the token's `jti` after validating the token and adds it to:

```python
_revoked_jtis
```

The frontend removes the token from localStorage and clears the authenticated user state.

The administrator is redirected to the login page.

### Important implementation limitation

`_revoked_jtis` is an in-memory Python data structure.

Consequently:

- Revoked tokens are forgotten when the process restarts.
- Different Uvicorn worker processes have independent memory.
- Separate backend instances do not share revocation state.

Therefore, EmployeeHub uses JWT access tokens with process-local revocation rather than fully stateless authentication.

A shared revocation store would be required for reliable revocation across multiple workers or application instances.

### Authentication Failure Responses

| Status | Meaning |
|---|---|
| 401 | Missing, invalid, expired or revoked authentication token |
| 403 | Authenticated user lacks required permissions |
| 404 | Requested resource does not exist |
| 422 | Request validation failure |

Exact responses depend on the endpoint and exception handling implementation.

### Authentication Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Frontend as Login UI / AuthContext
    participant Axios as apiClient.ts
    participant API as FastAPI Auth Router
    participant Security as app/security.py
    participant DB as PostgreSQL

    Admin->>Frontend: Enter email and password
    Frontend->>Axios: POST /auth/login
    Axios->>API: Login credentials
    API->>DB: Find user by normalized email
    DB-->>API: User record

    API->>Security: Verify Argon2 password hash

    alt Invalid credentials
        API-->>Axios: 401 Unauthorized
        Axios-->>Frontend: Login failure
    else Inactive account
        API-->>Axios: 403 Forbidden
        Axios-->>Frontend: Account inactive
    else Valid active user
        API->>Security: Create HS256 JWT
        Security-->>API: Signed access token
        API-->>Axios: 200 OK + access token
        Axios-->>Frontend: Login response
        Frontend->>Frontend: Store token in localStorage
        Frontend->>Axios: GET /auth/me
        Axios->>API: Bearer JWT
        API->>Security: Verify token and revocation
        API->>DB: Load current user
        DB-->>API: User record
        API-->>Frontend: UserResponse
        Frontend-->>Admin: Redirect to employees
    end

    Note over Admin,DB: Logout

    Admin->>Frontend: Click Logout
    Frontend->>Axios: POST /auth/logout
    Axios->>API: Bearer JWT
    API->>Security: Validate token and revoke jti
    Security-->>API: Token added to revocation set
    API-->>Axios: 200 OK
    Axios-->>Frontend: Logout response
    Frontend->>Frontend: Remove localStorage token
    Frontend->>Frontend: Clear user state
    Frontend-->>Admin: Redirect to login
```

---

# D. Database Architecture and Role Separation

EmployeeHub uses PostgreSQL 14.

Database:

```text
employee_db
```

Runtime database operations and schema migrations are deliberately separated.

### Runtime Role: app_user

Used by the running FastAPI application.

Responsibilities:

- SELECT
- INSERT
- UPDATE
- DELETE

It does not have general CREATE privileges on the public schema.

This follows the principle of least privilege.

The application should only have the database permissions it needs to perform its runtime operations.

### Migration Role: migration_user

Used by Alembic.

Responsibilities include schema changes such as:

- CREATE TABLE
- ALTER TABLE
- CREATE INDEX
- DROP TABLE
- Other required DDL operations

This role is used independently of the running application's database connection.

### Backup Role: backup_user

Used for read-only database backup operations.

Its permissions are separate from the application and migration roles.

---

# E. Database Migration Workflow (Alembic)

EmployeeHub uses Alembic for database schema version management.

Migrations are executed independently from FastAPI application startup.

## 1. SQLAlchemy Models

The domain models define the database structures.

Examples:

```text
domains/auth/models.py
domains/departments/models.py
domains/employees/models.py
```

These models inherit from the application's SQLAlchemy declarative base.

## 2. Base Metadata

The application's database module provides:

```python
Base.metadata
```

This metadata contains the table definitions registered by the imported models.

Alembic uses this metadata when comparing application models with the existing database schema.

## 3. Alembic Environment

The file:

```text
alembic/env.py
```

configures the migration environment.

It reads:

```text
MIGRATION_DATABASE_URL
```

This ensures migration commands use the migration database role rather than the runtime `app_user`.

## 4. Generate Migration

Command:

```bash
./venv/bin/alembic revision --autogenerate -m "initial_schema"
```

Alembic:

1. Loads the SQLAlchemy metadata.
2. Connects to PostgreSQL.
3. Inspects the existing database schema.
4. Compares database structures against model metadata.
5. Generates a candidate migration script.

The generated script must be reviewed before applying it.

Autogenerate is not guaranteed to detect every possible schema change.

## 5. Migration Version Files

Generated migration scripts are stored in:

```text
alembic/versions/
```

Example:

```text
ca278fa5b8d3_initial_schema.py
```

These scripts describe schema changes using Alembic operations.

They contain upgrade and downgrade operations.

## 6. Apply Migration

Command:

```bash
./venv/bin/alembic upgrade head
```

Alembic:

1. Connects using `migration_user`.
2. Reads the current migration revision.
3. Determines which migrations need to be applied.
4. Executes the required DDL operations.
5. Updates the `alembic_version` table.

The `alembic_version` table tracks the current schema revision.

It is not an application business table.

## 7. Runtime Application

When FastAPI starts:

```text
uvicorn main:app
```

The application connects to PostgreSQL using:

```text
DATABASE_URL
```

This URL uses `app_user`.

The application performs runtime database operations without executing schema migrations automatically.

### Migration Workflow Diagram

```mermaid
flowchart TD
    Models["Domain SQLAlchemy Models"]
    Base["Base.metadata"]
    Env["alembic/env.py"]
    Config["MIGRATION_DATABASE_URL"]
    Generate["Alembic revision --autogenerate"]
    Review["Review Generated Migration"]
    Versions["alembic/versions/*.py"]
    Upgrade["Alembic upgrade head"]
    DB[("PostgreSQL employee_db")]
    Runtime["FastAPI Runtime"]
    AppURL["DATABASE_URL"]
    AppUser["app_user"]

    Models --> Base
    Base --> Env
    Config --> Env
    Env --> Generate
    Generate --> Review
    Review --> Versions
    Versions --> Upgrade
    Upgrade -->|"DDL"| DB

    Runtime --> AppURL
    AppURL --> AppUser
    AppUser -->|"Runtime DML"| DB
```

---

# F. Important Architectural and Security Concepts

The following concepts are essential to understanding how EmployeeHub works internally.

| Concept | EmployeeHub implementation / relevance |
|---|---|
| Three-tier architecture | Presentation, application and data tiers |
| REST API | HTTP communication between React and FastAPI |
| Reverse proxy | Nginx forwards API requests to Uvicorn |
| ASGI | Communication interface between Uvicorn and FastAPI |
| Middleware | Request and response processing |
| Dependency Injection | FastAPI `Depends()` |
| Authentication | JWT verification and user lookup |
| Authorization | Role and permission checks |
| Password hashing | Argon2 through pwdlib |
| JWT | HS256-signed access token |
| Token revocation | In-memory `_revoked_jtis` |
| ORM | SQLAlchemy 2.0 |
| Database transaction | Commit and rollback |
| DDL | Database schema modifications |
| DML | Database data operations |
| Database migration | Alembic |
| Schema versioning | `alembic_version` |
| Least privilege | Separate PostgreSQL roles |

---

# G. Overall Understanding

EmployeeHub is not simply a React application connected to a FastAPI backend.

It is a system in which:

1. The browser executes the frontend application.
2. HTTP requests travel through a configured proxy.
3. Uvicorn provides the ASGI server interface.
4. FastAPI handles routing, dependencies, validation and application logic.
5. Authentication establishes the requesting user's identity.
6. Authorization determines whether the user can perform the operation.
7. SQLAlchemy translates application operations into SQL.
8. PostgreSQL executes database operations.
9. FastAPI generates the HTTP response.
10. The browser receives the response and updates the UI.

Database schema management is a separate workflow performed through Alembic with a dedicated migration database role.

The separation of application responsibilities, database permissions and schema management is an important part of EmployeeHub's architecture.