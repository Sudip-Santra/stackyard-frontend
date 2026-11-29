# Stackyard — Warehouse Management System (UI)

A warehouse management application for a 5×5 floor (columns A–E, rows 1–5). **A1 is the
transfer point**; the other 24 cells are storage locations that hold one pallet each. A single
shuttle moves pallets between A1 and storage.

This repository is the **React + TypeScript frontend**. The **Django REST Framework API** lives in
[`stackyard-backend`](https://github.com/Sudip-Santra/stackyard-backend) — its setup is in the [API README](https://github.com/Sudip-Santra/stackyard-backend#readme).

- [`DESIGN.md`](DESIGN.md) — interpretation of the brief, architecture, data model, workflows,
  permissions, validation and failure handling, trade-offs, deferred work, history-chart definition.
- [`AI_USAGE.md`](AI_USAGE.md) — how AI was used and how the output was verified.

---

## Contents

- [Links](#links)
- [Features by role](#features-by-role)
- [Tech stack](#tech-stack)
- [Supported runtimes](#supported-runtimes)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Demo accounts](#demo-accounts)
- [Tests](#tests)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)
- [Attribution](#attribution)

---

## Links

| | URL |
| --- | --- |
| UI repository (this) | <https://github.com/Sudip-Santra/stackyard-frontend> |
| API repository | <https://github.com/Sudip-Santra/stackyard-backend> — setup: [API README](https://github.com/Sudip-Santra/stackyard-backend#readme) |
| Hosted UI (HTTPS, Render) | <https://stackyard-kb2n.onrender.com> |
| Hosted API (HTTPS, Render) | <https://stackyard-api-rwrq.onrender.com> |
| **Browser login URL** | <https://stackyard-kb2n.onrender.com/login> |
| API docs (Swagger / ReDoc) | <https://stackyard-api-rwrq.onrender.com/docs> · <https://stackyard-api-rwrq.onrender.com/redoc> |
| Health check | <https://stackyard-api-rwrq.onrender.com/health/> |

Hosted on Render's free tier: the first request after ~15 minutes idle wakes the API (cold start,
up to about a minute). See [Deployment](#deployment).

---

## Features by role

All roles sign in and can view the warehouse map, pallet details and shuttle status.

| Feature | Admin | Auditor | Technician |
| --- | :---: | :---: | :---: |
| Warehouse map, pallet details, shuttle status | ✓ | ✓ | ✓ |
| Load / unload pallets | ✓ | – | ✓ |
| Auditor dashboard (current counts, 7-day history, inventory) | ✓ | ✓ | – |
| Activity log (full audit trail, filters, CSV export) | ✓ | ✓ | – |
| User administration (create, edit, reset password, remove/restore access) | ✓ | – | – |

Restrictions are **enforced by the API** (role permission classes) and **reflected in the UI**
(navigation, buttons and routes are hidden or show a 403 page).

**Warehouse map** — the full floor with A–E / 1–5 labels and a legend. Free storage is **green**,
occupied is **red**, and every cell also says `FREE` / `OCCUPIED` in text, so colour is never the
only signal. A1 is hatched and labelled `TRANSFER`. Selecting a location opens its pallet details.
The map refreshes every **3 seconds**, so changes from other sessions appear well within the
required five seconds; cells changed by anyone briefly flash.

**Load** — a side panel (a modal dialog anchored to the right; a bottom sheet on mobile) with pallet
number, barcode, item, quantity and a destination picker that only allows free storage cells.
Submitting represents palletization at A1 followed by the shuttle transfer. Success and failure are
shown as toasts and inline field errors; the map updates immediately.

**Unload** — select an occupied location → *Unload to A1* → confirm. The pallet returns to A1 and
leaves stock.

**Shuttle** — identifier, status, battery percentage (from the database), position and recent
transfers.

**Dashboard** — occupied / free counts, units in stock, 24 h movements, a stacked chart of
occupied vs free capacity for the past seven days (definition in [`DESIGN.md`](DESIGN.md#7-day-occupancy-history)),
occupancy by row, a sortable/searchable pallet inventory and recent activity.

**Users** (admin) — create users (Auditor or Technician), edit name/role, set a new password,
remove or restore access (with confirmation). Admin accounts are provisioned at setup.

**Activity log** (admin, auditor) — every sign-in, failed sign-in, permission denial, load,
unload, shuttle transfer and user change, with time-range, module, outcome and free-text filters.
Each row opens a detail panel (actor, target, before/after changes, request id, session, IP, device,
raw JSON).

The UI is responsive: a sidebar on desktop, a bottom tab bar and bottom-sheet panels on mobile.

---

## Tech stack

- **React 19 + TypeScript**, built with **Vite 8**
- **Tailwind CSS 4** with **shadcn/ui** components (Base UI primitives, `base-lyra` style)
- **react-router 7**, **recharts** (chart), **sonner** (toasts), **lucide-react** (icons)
- **Playwright** for end-to-end tests
- API: Django 5.2 + Django REST Framework (separate repository)

---

## Supported runtimes

| Runtime | Supported | Tested with |
| --- | --- | --- |
| Node.js | **≥ 20.19** (`engines` in `package.json`; `.nvmrc` = 22) | 24.20.0, npm 11.0.0 |
| Python (API) | **3.11** | 3.11.9 |
| Browser for tests | Chromium (installed by Playwright) | Playwright 1.65.1 |
| Database (API) | SQLite (local/evaluation), PostgreSQL 14+ (hosted) | SQLite 3, PostgreSQL 17 |

---

## Run locally

The UI expects the API at `http://127.0.0.1:8000` by default. Use `127.0.0.1` consistently (not
`localhost`): the session cookie and CORS are origin-specific.

### 1. API ([stackyard-backend](https://github.com/Sudip-Santra/stackyard-backend))

```bash
git clone https://github.com/Sudip-Santra/stackyard-backend.git
cd stackyard-backend
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                  # set EVAL_* demo passwords (12–128 chars, no spaces)
python manage.py migrate --noinput    # creates the 25 locations and shuttle SH-01
python manage.py seed_demo            # demo accounts + demo stock (idempotent)
python manage.py runserver 127.0.0.1:8000 --noreload
```

Without `DATABASE_URL` the API uses SQLite at `SQLITE_PATH` (default `./db.sqlite3`). Health check:
<http://127.0.0.1:8000/health/>. API docs: <http://127.0.0.1:8000/docs>.

Full API documentation (endpoints, auth, warehouse rules, seeding, environment variables):
[API README](https://github.com/Sudip-Santra/stackyard-backend#readme).

### 2. UI (this repository)

```bash
git clone https://github.com/Sudip-Santra/stackyard-frontend.git
cd stackyard-frontend
npm install
cp .env.example .env         # optional; defaults work for the setup above
npm start                    # Vite dev server on HOST:PORT (default 127.0.0.1:5173)
```

Open <http://127.0.0.1:5173/login> and sign in with a demo account.

Other scripts: `npm run build` (type-check + production build), `npm run preview`,
`npm run lint`, `npm run typecheck`.

### 3. End-to-end tests

With both servers running:

```bash
npx playwright install chromium     # once
npm test
```

---

## Environment variables

### UI (`.env` / process environment)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | API origin, no trailing slash. If unset, `API_BASE_URL` then `REACT_APP_API_BASE_URL` are used (the evaluator may supply any of them). Read in `vite.config.ts` and injected at build time. |
| `HOST` | `127.0.0.1` | Dev/preview server bind address (`npm start`). |
| `PORT` | `5173` | Dev server port (`npm start`); strict when set. |

### Playwright (`npm test`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `UI_BASE_URL` / `BASE_URL` | `http://127.0.0.1:5173` | UI under test. |
| `API_BASE_URL` | `http://127.0.0.1:8000` | API used for test setup, cleanup and backend-only assertions. |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | `playwright-report/results.json` | Full JSON report path. |
| `EVAL_ADMIN_USERNAME`, `EVAL_ADMIN_PASSWORD` | — | Demo admin credentials (required). |
| `EVAL_AUDITOR_USERNAME`, `EVAL_AUDITOR_PASSWORD` | — | Demo auditor credentials (required). |
| `EVAL_TECHNICIAN_USERNAME`, `EVAL_TECHNICIAN_PASSWORD` | — | Demo technician credentials (required). |

The Playwright config reads a local `.env` for convenience but **never overrides** variables that
are already set. `.env` is git-ignored; [`.env.example`](.env.example) contains placeholders only.

### API

See the [API README](https://github.com/Sudip-Santra/stackyard-backend#readme). The most relevant: `SQLITE_PATH`, `DATABASE_URL`, `EVAL_*`,
`CORS_ALLOWED_ORIGINS`, `DJANGO_ALLOWED_HOSTS`, `AUTH_TOKEN_TTL_DAYS` (default 7),
`AUTH_COOKIE_SECURE`, `AUTH_COOKIE_SAMESITE`, `WAREHOUSE_TIME_ZONE`.

---

## Demo accounts

| Role | Username |
| --- | --- |
| Admin | `demo_admin` |
| Auditor | `demo_auditor` |
| Technician | `demo_technician` |

Passwords are **not** in this repository. Locally they come from the `EVAL_*` variables you set;
`python manage.py seed_demo` creates or updates the accounts from them. Hosted passwords are
submitted separately. The login page's demo buttons fill the username only.

---

## Tests

### Command

```bash
npm test          # = playwright test (Chromium, non-interactive, exit code 0 on success)
```

- Reporter: `list` + full **JSON** report (every test, not failures only) at
  `PLAYWRIGHT_JSON_OUTPUT_FILE` (default `playwright-report/results.json`).
- No `webServer`: the suite targets an already-running UI and API.
- Credentials are read only from `EVAL_*` variables.
- Tests run serially (`workers: 1`) because they share one database. Each test creates uniquely
  named data (`PW-…` pallets, `pw.…` users) and cleans up after itself, so repeated runs against the
  same database pass.

### What is covered (18 tests, `tests/e2e/`)

| File | Scenarios |
| --- | --- |
| `auth.spec.ts` | Signed-out redirect; wrong password shows the API error; each role sees exactly its navigation; session cookie is HttpOnly, survives reload, sign-out ends it |
| `stock.spec.ts` | Technician loads through the UI → map, details panel and API agree → unloads with confirmation; client-side validation; duplicate pallet number rejected by the server and shown on the field; occupied cells and A1 not selectable |
| `access.spec.ts` | Auditor read-only in the UI; **API returns 403** for out-of-role calls (auditor load/unload/users; technician dashboard/activity/users); 403 and 404 screens |
| `live-updates.spec.ts` | Another session's load **and** unload appear on the map within 5 s |
| `dashboard-shuttle.spec.ts` | Dashboard counts equal the API; 7 history points, each occupied + free = 24, today's point equals live stock; shuttle id/status/battery equal the API for every role |
| `users.spec.ts` | Admin creates a user (only Auditor/Technician offered) → user can sign in → admin removes access → sign-in returns 403 |

The API repository additionally has **85 unit/integration tests** (`python manage.py test apps`),
run on both SQLite and PostgreSQL, covering permissions, validation, database constraints, a
simulated concurrent-load race, the history definition, seeding idempotency and the CSRF checks.

### Recorded results

Rehearsal of the evaluation flow on **29 Nov 2026** (Windows 11, Node 24.20.0, Python 3.11.9,
Playwright 1.65.1, Chromium): fresh SQLite database → `migrate --noinput` → `seed_demo` →
`runserver 127.0.0.1:8000 --noreload` → Vite dev server → `npm test`.

| Run | Database | Result | Duration |
| --- | --- | --- | --- |
| 1 | fresh SQLite | **18 passed**, 0 failed, 0 skipped, 0 flaky | 69 s |
| 2 | same SQLite DB (repeatability) | **18 passed** | ~66 s |
| earlier runs | PostgreSQL 17 (development DB) | 18 passed on each of the last 4 full runs | ~70 s |
| hosted | Render (UI + API + PostgreSQL 16), via the UI's `/api` proxy, hosted demo accounts | **17 passed** (user-creation test excluded so the hosted demo isn't left with test users) | 2.6 min |

The full JSON report of run 1 is committed at
[`docs/test-results/playwright-2026-11-29-sqlite.json`](docs/test-results/playwright-2026-11-29-sqlite.json)
(local paths replaced with `<repo>`).

Failures found by the suite during development and fixed:

- **Live updates could exceed 5 s.** With 5 s polling, a change made just after a poll appeared
  after ~5 s + request time. Polling is now every 3 s.
- **JSON report disappeared.** It was written under `test-results/`, which Playwright clears at the
  start of every run; the default moved to `playwright-report/`.
- One test locator was ambiguous (matched three elements); scoped to the main content.

### Known test gaps

- Concurrent loads into the same location are covered by an API test (simulated race), not by
  Playwright.
- No Playwright run at mobile viewport; responsive layouts were checked manually.
- Tests need the seeded floor (at least one occupied and two free locations); otherwise the
  affected tests **skip** rather than fail.
- Serial execution (shared database) makes the suite ~70 s.

---

## Deployment

Hosted on **Render** (free tier), Singapore region:

```mermaid
flowchart LR
  B[Browser] -- "HTTPS" --> S["Static site<br/>stackyard-kb2n.onrender.com<br/>(Vite build in dist/)"]
  S -- "rewrite /api/* (proxy)" --> W["Web service<br/>stackyard-api-rwrq.onrender.com<br/>gunicorn + Django"]
  W --> P[("Render PostgreSQL 16<br/>free, persistent")]
```

| Service | Source | Build | Start / publish |
| --- | --- | --- | --- |
| UI — static site | `stackyard-frontend@main` | `npm ci && npm run build` with `VITE_API_BASE_URL=/` | publishes `dist/`; rewrites `/api/*` → API, `/*` → `/index.html` |
| API — web service | `stackyard-backend@main` | `pip install -r requirements.txt && python manage.py migrate --noinput && python manage.py seed_demo` | `gunicorn config.wsgi:application --workers 2`; health check `/health/` |
| Database | Render PostgreSQL 16 (free) | — | connection string in the API's `DATABASE_URL` |

- **Why the `/api` proxy:** `*.onrender.com` subdomains are different *sites* to browsers, so a
  cookie set directly by the API would be third-party and may be blocked. Proxying through the UI
  makes the HttpOnly session cookie first-party (`Secure; SameSite=Lax`).
- **Secrets** (database URL, Django secret key, hosted demo passwords) are set only in Render's
  environment, never in the repositories. Each repo has a `render.yaml` describing its service.
- **Deploys** are triggered from Render (the repositories are linked by public URL, so pushes don't
  auto-deploy).

**Differences between local and hosted operation** [brief §7]

| | Local / evaluation | Hosted (Render) |
| --- | --- | --- |
| Database | SQLite at `SQLITE_PATH` (or PostgreSQL via `DATABASE_URL`) | Render PostgreSQL 16 |
| API server | `manage.py runserver` | gunicorn (2 workers) |
| UI | Vite dev server (`npm start`) | static production build |
| API address in the UI | `http://127.0.0.1:8000` (CORS + `SameSite=Lax`, same site) | same origin via `/api` proxy |
| Cookie | `HttpOnly; SameSite=Lax` over http | `HttpOnly; Secure; SameSite=Lax` over https, HSTS |
| `DEBUG` | `true` in the local `.env` | `false` (plus nosniff, `X-Frame-Options: DENY`, referrer policy) |
| Demo data | `seed_demo` with your local `EVAL_*` | `seed_demo` at build with separate hosted passwords |
| Day boundaries for the history chart | `WAREHOUSE_TIME_ZONE` (default UTC) | `Asia/Kolkata` |

---

## Project structure

```
src/
  components/         shared UI: side panel, confirm dialog, status (403/404) page, layout, shadcn/ui
  features/
    auth/             session context (GET /api/auth/me), route guards
    warehouse/        floor grid, load/unload panels, location picker, 3 s polling context
    users/            user side panel (view / create / edit / password)
    activity/         activity detail panel, module/action metadata
    shuttle/          status badge, battery gauge
  pages/              warehouse map, dashboard, shuttle, users, activity log, login
  lib/                api client, types, permissions, validation, formatting
tests/e2e/            Playwright suite + support helpers
docs/test-results/    recorded Playwright JSON report
playwright.config.ts  reporter, base URL, no webServer
vite.config.ts        API base URL mapping, HOST/PORT
```

---

## Known limitations

- **Free-tier hosting:** the Render API sleeps after ~15 minutes without traffic; the first request
  afterwards can take up to about a minute. The free Render PostgreSQL database expires on
  **29 Dec 2026** (after the required availability window).
- **Hosted cookies:** the session cookie is first-party because the UI proxies `/api`. Calling the
  hosted API directly from another site would need `AUTH_COOKIE_SAMESITE=None`, which some browsers
  (e.g. Safari) block.
- **Polling, not push:** updates arrive within ~3 s via polling; there are no WebSockets/SSE
  (rationale in `DESIGN.md`).
- **No user deletion:** access is removed (deactivated) instead, preserving the audit trail.
- **Shuttle values are static data:** status/battery come from the database; there is no
  simulation or hardware link (as the brief allows).
- **No rate limiting** on sign-in.

---

## Attribution

- UI components from [shadcn/ui](https://ui.shadcn.com) (MIT), generated into `src/components/ui/`
  and adapted (sharp corners, compact sizing). Primitives from [Base UI](https://base-ui.com) (MIT).
- Icons: [Lucide](https://lucide.dev) (ISC). Font: IBM Plex Sans (SIL OFL) via Fontsource.
- Charts: [Recharts](https://recharts.org) (MIT). Toasts: [Sonner](https://sonner.emilkowal.ski) (MIT).
- Project scaffolded with the shadcn Vite template (initial commit). Application code, tests and
  documentation were written for this assessment with AI assistance — see [`AI_USAGE.md`](AI_USAGE.md).
