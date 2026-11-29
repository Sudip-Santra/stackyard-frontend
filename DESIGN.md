# Design

How the brief was interpreted, how the system is built, and why. Section numbers in brackets refer
to the brief (e.g. [§3]).

Repositories: UI [stackyard-frontend](https://github.com/Sudip-Santra/stackyard-frontend) · API [stackyard-backend](https://github.com/Sudip-Santra/stackyard-backend).
Setup and test instructions: [README](README.md) · API details: [API README](https://github.com/Sudip-Santra/stackyard-backend#readme) ·
AI usage: [AI_USAGE.md](AI_USAGE.md).

## Contents

1. [Interpretation of the brief](#1-interpretation-of-the-brief)
2. [Architecture](#2-architecture)
3. [Data model](#3-data-model)
4. [API](#4-api)
5. [Workflows](#5-workflows)
6. [Permissions](#6-permissions)
7. [7-day occupancy history](#7-day-occupancy-history)
8. [Assumptions](#8-assumptions)
9. [Validation](#9-validation)
10. [Failure handling and concurrency](#10-failure-handling-and-concurrency)
11. [Security](#11-security)
12. [Seed data and setup](#12-seed-data-and-setup)
13. [Testing strategy](#13-testing-strategy)
14. [Trade-offs](#14-trade-offs)
15. [Deferred work](#15-deferred-work)

---

## 1. Interpretation of the brief

- **Floor** [§1]: a fixed 5×5 grid. A1 is a **transient transfer point**, never storage; the other
  24 cells hold at most one pallet each. Locations are structural data created by a migration.
- **Load** [§3]: one atomic operation representing palletization at A1 plus the shuttle transfer to
  the chosen free storage location. **Unload**: one atomic operation moving the pallet back to A1,
  after which it leaves stock. There is no separate "clear A1" step (as specified).
- **Operations complete immediately** [§1]: no movement simulation. The shuttle's position is set
  back to A1 after each operation, and its status/battery are stored values [§3].
- **Roles** [§2]: three fixed roles. Auditors are strictly read-only. Admins can do everything,
  but may **assign only Auditor or Technician** (the brief's wording); admin accounts are
  provisioned at setup (see [§6](#6-permissions)).
- **"Remove user access"** [§2] is implemented as deactivation (revocable, history preserved), not
  deletion.
- **"Within five seconds"** [§3]: polling is used, at a 3 s interval so the worst case
  (interval + request time) stays under 5 s.
- **Dialog for Load** [§3]: implemented as a side panel. It is still a modal dialog (focus-trapped,
  `role="dialog"`, Escape to close), presented as a right-hand drawer on desktop and a bottom sheet
  on mobile; this keeps the map visible and gives the form room on small screens. The same pattern
  is used for viewing, creating and editing everywhere; destructive actions (unload, remove access)
  use a centred confirmation dialog.
- **Additional feature**: a full **activity log** (audit trail) for admins and auditors. It supports
  "inspect occupancy and pallet placement" [§2] and makes failures visible, without displacing any
  requested workflow.

---

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React SPA (Vite)<br/>polls /api/warehouse every 3 s"]
  end
  subgraph API["Django + DRF"]
    MW["RequestContext middleware<br/>(request id, IP, device)"]
    AUTH["SessionTokenAuthentication<br/>cookie or Bearer + Origin check"]
    PERM["Role permission classes"]
    SVC["Services<br/>(business rules, transactions)"]
    ACT["record_activity()"]
  end
  DB[("SQLite (local/eval)<br/>PostgreSQL (hosted)")]

  UI -- "fetch, credentials: include<br/>HttpOnly session cookie" --> MW --> AUTH --> PERM --> SVC
  SVC --> DB
  SVC --> ACT --> DB
```

**Backend layout** — one Django app per area, each with the same shape:

Source: [`stackyard-backend/apps`](https://github.com/Sudip-Santra/stackyard-backend/tree/main/apps).

| App | Responsibility |
| --- | --- |
| `core` | permissions, uniform errors, request context, CSRF origin check, `/health/`, `seed_demo` |
| `accounts` | custom `User` (role), hashed session tokens, auth + user-admin endpoints |
| `warehouse` | `Location`, `Pallet`, `Movement`; load/unload services; floor snapshot |
| `shuttle` | the `Shuttle` record and status endpoint |
| `dashboard` | summary statistics and derived 7-day history |
| `activity` | `ActivityEntry`, `record_activity()`, filtered log endpoint |

Inside each app: `models.py` (data + DB constraints) → `services.py` (business rules, one
transaction per operation) → `serializers.py` (request/response shape) → `views.py` (HTTP only:
permission check, call service, serialise). Views stay thin so the rules are testable without HTTP.

**Frontend layout** — `pages/` (routes), `features/` (domain UI: warehouse, users, activity, auth),
`components/` (shared: side panel, confirm dialog, status page, shadcn/ui), `lib/api.ts` (the only
module that talks HTTP, normalising errors to `ApiError {status, message, fieldErrors}`).
A single `WarehouseProvider` polls the floor snapshot so the map, shuttle card and dashboard always
agree.

**Hosting** — Render: static UI site that proxies `/api/*` to a gunicorn/Django web service, backed
by Render PostgreSQL. The proxy keeps the session cookie first-party. Details and local-vs-hosted
differences: [README → Deployment](README.md#deployment).

**Configuration** — all environment-driven. The API selects PostgreSQL when `DATABASE_URL` is set,
otherwise SQLite at `SQLITE_PATH`. The UI resolves its API URL from `VITE_API_BASE_URL`,
`API_BASE_URL` or `REACT_APP_API_BASE_URL` (first non-empty) in `vite.config.ts`.

---

## 3. Data model

```mermaid
erDiagram
  USER ||--o{ AUTH_TOKEN : "signs in with"
  USER ||--o{ PALLET : "loaded_by / unloaded_by"
  USER ||--o{ MOVEMENT : performed_by
  USER ||--o{ ACTIVITY_ENTRY : actor
  LOCATION ||--o| PALLET : "holds (in stock)"
  LOCATION ||--o{ MOVEMENT : at
  PALLET ||--o{ MOVEMENT : "moved in"
  LOCATION ||--|| SHUTTLE : position

  USER {
    string username "unique, lowercase"
    string full_name
    string role "admin|auditor|technician"
    bool is_active "false = access removed"
  }
  AUTH_TOKEN {
    string key_hash "SHA-256 of token"
    string ref "ses_… (audit)"
    datetime expires_at
    datetime last_used_at
  }
  LOCATION {
    string code PK "A1…E5"
    string column
    int row
    string kind "transfer|storage"
  }
  PALLET {
    string pallet_number
    string barcode
    string product
    int quantity
    string status "in_stock|unloaded"
    datetime loaded_at
    datetime unloaded_at
  }
  MOVEMENT {
    string type "load|unload"
    datetime at
  }
  SHUTTLE {
    string code "SH-01"
    string status "idle|busy|charging|fault"
    int battery "0-100"
  }
  ACTIVITY_ENTRY {
    datetime at
    string module
    string action
    string outcome
    string summary
    json changes
    json metadata
    string request_id
    string session_ref
  }
```

**Integrity enforced by the database** (constraints in migrations, on SQLite and PostgreSQL):

| Constraint | Rule |
| --- | --- |
| `one_pallet_per_location` | partial unique `(location) WHERE status = 'in_stock'` |
| `unique_in_stock_pallet_number` / `unique_in_stock_barcode` | a physical pallet can't be in stock twice; the same number may return after it left |
| `in_stock_pallet_in_storage_location` | an in-stock pallet always has a location, and it is never A1 |
| `pallet_quantity_range` | 1 ≤ quantity ≤ 100 000 |
| `shuttle_battery_0_100` | 0 ≤ battery ≤ 100 |

Pallets are **kept after unloading** (`status = unloaded`, `location = NULL`), and every transfer is a
`Movement`, so history and the occupancy chart are reconstructible. `ActivityEntry` snapshots the
actor's username, name and role, so the log stays accurate if a user is later renamed or deactivated.

---

## 4. API

All endpoints are JSON under `/api/`; errors are always `{"detail": "...", "fieldErrors": {...}}`.
Interactive docs: `/docs` (Swagger UI), `/redoc`, schema at `/openapi.json`.

| Method | Path | Roles |
| --- | --- | --- |
| GET | `/health/` | public — readiness: 200 when API + DB respond, 503 otherwise |
| POST | `/api/auth/login` · `/api/auth/logout` · GET `/api/auth/me` | public / signed-in |
| GET | `/api/warehouse` (floor snapshot) · `/api/warehouse/movements` · `/api/shuttle` | all roles |
| POST | `/api/warehouse/load` · `/api/warehouse/locations/{code}/unload` | admin, technician |
| GET | `/api/dashboard` · `/api/dashboard/history` | admin, auditor |
| GET | `/api/activity?from&to&modules&outcome&q&offset&limit` | admin, auditor |
| GET/POST | `/api/users` · GET/PATCH `/api/users/{id}` · POST `/api/users/{id}/password` · `/api/users/{id}/access` | admin |

---

## 5. Workflows

### Load

```mermaid
sequenceDiagram
  participant T as Technician (UI)
  participant A as API
  participant D as DB
  T->>A: POST /api/warehouse/load {palletNumber, barcode, product, quantity, location}
  A->>A: authenticate (cookie + Origin) · CanOperateStock · validate fields
  A->>D: BEGIN · SELECT location FOR UPDATE
  A->>D: checks: storage cell? free? number/barcode not in stock? shuttle not in fault?
  A->>D: INSERT pallet · INSERT movement(load) · shuttle.position = A1 · INSERT activity ×2
  A->>D: COMMIT
  A-->>T: 201 pallet
  Note over T: map refetches immediately; other sessions see it on their next 3 s poll
```

On any rule violation the transaction rolls back, **then** a `load_failed` activity entry is written
(outside the rolled-back transaction, so the failure itself is never lost) and the client receives
400/409 with field errors.

### Unload
`POST /api/warehouse/locations/{code}/unload` → same pattern: lock the location, require an in-stock
pallet, mark it `unloaded`, clear its location, write an `unload` movement, park the shuttle at A1,
record activity. The UI asks for confirmation first.

### Live updates
The floor snapshot is polled every 3 s while the tab is visible (paused when hidden, refetched on
return, refetched immediately after the user's own changes). The sidebar shows "Live · just synced /
Ns ago" or "Offline · retrying". `Cache-Control: no-store` prevents stale responses.

### Sign-in and session
`POST /api/auth/login` → the server creates a random token, stores only its SHA-256 hash with an
expiry of `AUTH_TOKEN_TTL_DAYS` (7), and returns it **only** as an HttpOnly `sy_session` cookie. The
SPA learns who is signed in from `GET /api/auth/me`. Sign-out deletes the token row and clears the
cookie.

### User administration
Create (Auditor/Technician, password policy) → edit name/role → set password (revokes that user's
other sessions) → remove access (revokes all sessions, blocks sign-in) / restore access. Every
step, including rejected attempts, is in the activity log.

---

## 6. Permissions

Enforced on the API by DRF permission classes (`apps/core/permissions.py`); the default is
`IsAuthenticated`, so an endpoint that forgets to declare a class still requires sign-in.

| Capability | Admin | Auditor | Technician | Class |
| --- | :---: | :---: | :---: | --- |
| View map, pallets, shuttle, movements | ✓ | ✓ | ✓ | `IsAuthenticated` |
| Load / unload | ✓ | | ✓ | `CanOperateStock` |
| Dashboard, activity log | ✓ | ✓ | | `IsAuditorOrAdmin` |
| User administration | ✓ | | | `IsAdmin` |

Denied requests return **403** and are recorded as `permission_denied` (by the shared exception
handler, so no view can forget). The UI mirrors the same matrix (`src/lib/permissions.ts`): hidden
navigation and actions, and a 403 page for direct URL access.

**Safeguards**
- Admins assign only **Auditor** or **Technician**; admin accounts come from `seed_demo`, and their
  role can't be changed in the app. A compromised admin session therefore can't mint more admins.
- Admins can't change their own role or remove their own access; the last active admin can't be
  deactivated.
- Removing access or resetting a password revokes that user's sessions immediately.

---

## 7-day occupancy history

**Definition (shown under the chart and returned by the API):**

- For each **past day D**, *occupied* = the number of storage locations holding a pallet at the
  **end of D** (23:59:59.999999 in `WAREHOUSE_TIME_ZONE`, default UTC): pallets loaded at or before
  that instant and not unloaded until after it. *Free* = 24 − occupied.
- **Today** is the **live** count, identical to what the map shows.
- The chart shows the 6 previous days plus today.

**How it relates to current state:** the values are **derived from the pallet records**
(`loaded_at` / `unloaded_at`) in one aggregate query with a conditional `COUNT` per day. Nothing is
stored separately, so the history can never contradict the current state: today's bar always equals
the map, and every earlier bar is explained by recorded movements. No scheduled snapshot job is
needed.

**Sample history:** `seed_demo` creates reproducible demo stock — 11 pallets in stock and 11 that
arrived and left during the past ~11 days, with their movements — at times relative to "now", so a
fresh database always shows a realistic week (e.g. 8, 7, 8, 9, 8, 9, then today's 11).

Edge cases covered by tests: a pallet unloaded just after midnight counts for the previous day; a
pallet that arrives and leaves on the same day is not counted; day boundaries follow the configured
time zone.

---

## 8. Assumptions

- One warehouse, one floor, one shuttle (`SH-01`).
- Pallet numbers and barcodes identify a *physical* pallet: unique among pallets currently in
  stock, but a pallet may be loaded again after it has left.
- Pallet numbers are stored upper-case; barcodes are alphanumeric (numeric EAN/UPC codes fit).
- Load requires a destination chosen by the user (no automatic slotting).
- Quantity is a whole number of units, 1–100 000.
- A shuttle in `fault` status pauses stock operations (409). Other statuses don't block, since
  operations complete immediately.
- Usernames are case-insensitive (stored lower-case), 3–30 characters `a–z 0–9 . _ -`.
- Passwords: 12–128 characters, no whitespace (the brief's rule for demo passwords, applied to all).
- Times are stored in UTC; the UI shows local time.

---

## 9. Validation

Validated on the **client** for fast feedback and **always re-validated on the server**, which is the
authority. Server errors are returned per field and shown under the matching input.

| Field | Rule |
| --- | --- |
| Pallet number | required, `^[A-Z0-9-]{3,32}$` after upper-casing; not already in stock |
| Barcode | required, `^[A-Za-z0-9]{6,32}$`; not already in stock |
| Item / product | required, ≤ 120 characters |
| Quantity | integer 1–100 000 |
| Destination | existing location, storage (not A1), currently free |
| Username | `^[a-z0-9._-]{3,30}$`, unique |
| Full name | required, ≤ 80 characters |
| Role (create/update) | `auditor` or `technician` |
| Activity filters | known modules, valid ISO dates, `from` ≤ `to`, `limit` 1–5000 |

---

## 10. Failure handling and concurrency

| Situation | Behaviour |
| --- | --- |
| Two users load into the same cell at once | location row locked (`SELECT … FOR UPDATE` on PostgreSQL; SQLite serialises writers); if a race still reaches the insert, the partial unique constraint fails → **409** "C3 was just filled by another session", nothing partially saved (tested with a simulated race) |
| Unload of an already-empty cell (other session got there first) | **409** with an explanation; the UI refreshes |
| Destination filled while the load form is open | picker updates live; the field shows "no longer free"; the server rejects with 409 if submitted anyway |
| Duplicate pallet number / barcode in stock | **409** with field errors |
| Shuttle in fault | **409**, operation not performed |
| Invalid input | **400** with `fieldErrors` |
| Session expired / revoked | **401** → the UI signs out with a message |
| Out-of-role request | **403**, recorded in the activity log |
| API unreachable | UI keeps the last data, shows "Offline · retrying", keeps polling |
| Database down | `/health/` returns **503** `degraded` (no connection details leaked); Postgres connections time out after 5 s |

Every rejected operation is written to the activity log **after** its transaction rolls back, so
failures are auditable.

---

## 11. Security

- **Sessions — opaque tokens, not JWT.** A random 256-bit token; only its SHA-256 hash is stored.
  Chosen over JWT because the brief requires **revocation** (remove access, password reset): deleting
  the row ends the session immediately, which stateless JWTs can't do without a blocklist (i.e. a
  database lookup anyway). With one API and one database, the per-request lookup is trivial.
- **HttpOnly cookie** (`sy_session`, `SameSite=Lax`, `Secure` configurable, max-age = TTL). The token
  is never returned in a response body or stored in `localStorage`, so injected scripts can't read
  it. Lifetime `AUTH_TOKEN_TTL_DAYS` (default 7).
- **CSRF** — cookie-authenticated POST/PATCH requests, and login, must carry an `Origin`/`Referer`
  that is in `CORS_ALLOWED_ORIGINS` or the API's own origin; otherwise 403. Together with
  `SameSite=Lax` (cross-site form posts don't carry the cookie) and a strict CORS allow-list. Verified
  with a simulated attacker page.
- **Bearer header** still accepted for API clients and tests (not ambient, so no CSRF exposure).
- **Passwords** hashed with Django's PBKDF2; policy 12–128, no whitespace. Wrong password and unknown
  user return the same message, and unknown users still incur a hash so timing doesn't reveal valid
  usernames.
- **Least privilege** — deny-by-default authentication, per-view role classes, admin role not
  assignable from the app.
- **Secrets** — none in either repository; `.env` files are git-ignored, `.env.example` holds
  placeholders. Demo passwords are never printed or logged by `seed_demo`. The production build was
  checked to contain no `EVAL_*` values.
- **Audit** — every security-relevant event (sign-in, failed sign-in, denial, user change) is in the
  activity log with request id, session ref, IP and device. `X-Forwarded-For` is trusted only when
  `TRUST_X_FORWARDED_FOR=true` (behind a known proxy).

---

## 12. Seed data and setup

- **Migrations** create the 25 locations and shuttle `SH-01` (structural data), so every fresh
  `migrate --noinput` has a usable floor.
- **`python manage.py seed_demo`** (listed in the API's `evaluation.json`):
  - creates or updates `demo_admin`, `demo_auditor`, `demo_technician` from `EVAL_*` variables;
    re-running never duplicates accounts and restores each demo account's role and access;
  - never modifies or deletes non-demo accounts; no destructive reset exists;
  - fails without writing anything if a password is missing for an account that doesn't exist yet;
  - creates demo stock and its history **only if the warehouse has never held a pallet**, so real
    operations are never overwritten.

---

## 13. Testing strategy

- **API (85 tests, `python manage.py test apps`)**, run on SQLite and PostgreSQL: permission matrix,
  validation, every DB constraint, a simulated lost race, failure logging, cookie flags and TTL, CSRF
  origin checks, the history definition (day boundaries, time zones, live == current), seeding
  idempotency, activity filters.
- **End-to-end (18 Playwright tests, `npm test`)** against the running UI and API: each role's
  sign-in and navigation, load/inspect/unload through the UI cross-checked with the API, server-side
  validation surfacing in the form, backend 403s for out-of-role calls (as if the UI were bypassed),
  live updates from another session within 5 s, dashboard figures vs API, user lifecycle. Unique test
  data + cleanup make runs repeatable. Recorded results are in the README.

---

## 14. Trade-offs

| Decision | Alternative | Why |
| --- | --- | --- |
| **Polling every 3 s** | WebSockets / SSE | The brief accepts polling. Push would need ASGI + Django Channels (+ Redis) or a long-lived SSE stream; evaluation runs `runserver` (WSGI) on SQLite, which has no change notifications, and free hosts sleep/drop long connections. If push were required: SSE driven by PostgreSQL `LISTEN/NOTIFY`, with polling as fallback (WebSockets unnecessary, updates are one-way). |
| **Opaque DB tokens** | JWT | Instant revocation is a requirement; single API + DB. |
| **HttpOnly cookie** | `localStorage` + Bearer | Not readable by scripts. Cost: CSRF defence (Origin check + SameSite) and cross-site cookie handling when hosted. |
| **Derived history** | Stored daily snapshots + scheduled job | Always consistent with current state, no cron, reproducible from seed. Cost: one aggregate query per request (cheap at this scale). |
| **Django ORM + DB constraints** | Raw SQL / other migration tools | The brief requires `manage.py migrate`; the ORM handles SQLite and PostgreSQL identically and constraints live in migrations. Queries are simple; the history uses one conditional-count aggregate. |
| **Deactivate, not delete** | Hard delete | The brief asks to "remove access"; preserves the audit trail; reversible. |
| **Admin role not assignable in-app** | Admins can create admins | Matches the brief's wording; prevents privilege escalation. |
| **Side panel for forms** | Centred modal | Keeps the map in view; better on mobile (bottom sheet). Still a modal dialog semantically. |
| **SQLite locally, PostgreSQL hosted** | One engine everywhere | SQLite is required for evaluation; hosted filesystems are ephemeral. Code is engine-agnostic and tests run on both. |
| **UI proxies `/api` (same origin)** | UI calls the API host directly | Keeps the session cookie first-party on free subdomains; no `SameSite=None`, no third-party-cookie blocking. Cost: one extra hop through Render's edge. |
| **Render PostgreSQL (free)** | Neon / other managed Postgres | One provider, created via API; its 30-day expiry (29 Dec 2026) covers the required 14 days after the deadline. |
| **`/health/` answered before Host validation** | Add the platform's internal host to `ALLOWED_HOSTS` | Health checkers use internal addresses that change; the probe returns nothing host-dependent, and every other path still validates `Host`. |
| **Serial e2e tests** | Parallel workers | Tests share one database; serial + unique data keeps them deterministic. |

---

## 15. Deferred work

- Real-time push (SSE with PostgreSQL `LISTEN/NOTIFY`), with polling as fallback.
- Conditional polling (`ETag` / `304 Not Modified`) and exponential back-off when offline.
- Sign-in rate limiting / lockout.
- Shuttle management (status editing, battery history) — out of scope per the brief.
- Pallet search across history (unloaded pallets), CSV export of inventory.
- Playwright coverage at mobile viewport; visual regression tests.
- Internationalisation; the UI is English-only.
