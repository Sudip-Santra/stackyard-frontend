# AI usage

## Tools

- **Claude Code** (Anthropic), model **Claude Opus 5.5**, used through the **Claude Code
  extension in the Antigravity IDE**. It worked as a coding agent across both repositories
  ([UI](https://github.com/Sudip-Santra/stackyard-frontend),
  [API](https://github.com/Sudip-Santra/stackyard-backend)): reading and editing files, running shell
  commands (tests, migrations, linters, builds) and driving a headless Chromium via Playwright to
  check the UI.
- For deployment, the agent used **Render's REST API** with an API key I provided (revoked
  afterwards) to create the database, both services, routes and environment variables, and to read
  build logs. Secrets were kept out of the repositories and command output.
- No other AI tools were used for code. All work was reviewed and directed by me.

## How I worked

I used the agent as a pair programmer and kept the decisions. A typical loop: I described what I
wanted (or asked for options), the agent proposed an approach, I chose or corrected it, the agent
implemented it, ran the checks, and showed me the results (test output, screenshots). I reviewed the
UI in my own browser throughout and asked for changes, and committed in small, reviewed steps.

Order of work: frontend UI against an in-browser mock → Django API, app by app (health, accounts +
RBAC + activity log, warehouse + shuttle, dashboard, activity API) → frontend wired to the real API
(mock deleted) → cookie-based sessions → Playwright suite → documentation.

## What the AI did

- **Frontend**: page and component implementation from my design direction (shadcn/ui, sharp
  corners, compact layout, side-panel CRUD, bottom sheet on mobile), the API client, route guards,
  403/404 pages.
- **Backend**: Django project and apps, models with database constraints, migrations (including data
  migrations for the floor and shuttle), services, serializers, views, permissions, OpenAPI docs,
  `seed_demo`, unit tests.
- **Tests**: the Playwright configuration and the 18 end-to-end tests; the 85 API tests.
- **Documentation**: drafts of `README.md`, `DESIGN.md`, this file and the API README, which I
  reviewed.
- **Debugging**: diagnosing failures found by tests and manual checks (listed below).

## Decisions I made

- Visual design: sharp edges, compact density, teal primary, green/red floor cells; login page and
  403/404 layouts iterated from my screenshots and feedback.
- Interaction pattern: right-hand side panel for view/create/edit (bottom sheet at ~72 % height on
  mobile), confirmation dialogs for unload and remove access.
- Persistence: I initially wanted raw SQL with Alembic; after discussing the brief's requirement for
  `manage.py migrate` and SQLite/PostgreSQL portability, I chose the **Django ORM with database
  constraints**.
- **SQLite locally, PostgreSQL hosted**, switched by `DATABASE_URL`.
- Auth: asked to move the token **from `localStorage` to an HttpOnly cookie**, with a **7-day
  session lifetime configurable via `.env`**; kept opaque, revocable tokens rather than JWT.
- RBAC via per-view permission classes; audit logging explicit in services rather than middleware.
- **Admins may assign only Auditor or Technician** (brief wording); no user deletion, only access
  removal.
- **Polling instead of WebSockets/SSE** after weighing the options.
- One host name (`127.0.0.1`) everywhere locally to avoid IPv6/CORS/cookie mismatches.

## How I checked the output

- **Automated tests** on every backend change: `python manage.py test apps` on **both SQLite and
  PostgreSQL** (85 tests at the end).
- **OpenAPI schema validation** (`manage.py spectacular --validate --fail-on-warn`) after API changes.
- **Frontend**: `tsc -b`, ESLint and a production build after each change; a check that the built
  bundle contains no `EVAL_*` passwords.
- **Live checks** against running servers: `curl` against endpoints, scripted login/load/unload
  flows, and headless-browser screenshots at desktop and mobile sizes, which I reviewed.
- **End-to-end suite** run repeatedly against the same database (repeatability), and finally a
  rehearsal of the evaluation flow on a **fresh SQLite database** (`migrate --noinput` →
  `seed_demo` → `runserver` → `npm test`): 18/18 passed twice.
- **Security checks**: confirmed the session cookie is HttpOnly/SameSite and invisible to
  `document.cookie`; simulated an attacker page posting to the API and confirmed the unload was
  blocked; verified `seed_demo` never prints or logs passwords.

## Concrete corrections made during development

| Problem | How it was found | Fix |
| --- | --- | --- |
| Empty `DATABASE_URL` crashed settings instead of falling back to SQLite | running tests with the variable blank | treat empty as unset |
| `/openapi.json` served YAML | schema smoke test | JSON schema view |
| Failed sign-ins for unknown users didn't record the attempted username | unit test | pass it through to the activity entry |
| Map changes could appear after slightly more than 5 s | Playwright live-update test failed | polling interval 5 s → 3 s |
| JSON test report vanished between runs | report file missing after a run | moved out of Playwright's `test-results/` |
| `set_cookie` with both `expires` and `max_age` raised on Django 5 | unit tests | derive `max_age` from the token's expiry |
| A "forged Origin" check gave a false result (browsers ignore a script-set `Origin`) | reviewing the result | replaced with a real cross-site page simulation |
| Ambiguous test locator (three matches) | Playwright strict mode | scoped to the main content |
| Thin 7-day chart on a fresh database | reviewing seeded output | more historical demo pallets |
| Slow test suite (42 s) from password hashing | timing | fast hasher in tests only |
| Stray `auth_user` tables from switching to a custom user model | inspecting the dev database | rebuilt the empty dev schema |
| An unrequested `@types/node` version bump appeared | `git status` before commit | discarded |
| Absolute local paths in the recorded test report | scanning before commit | replaced with `<repo>` |
| Hosted API never went live: Render's health checks got `400` | build logs showed `/health/` returning 400 (internal `Host` not in `ALLOWED_HOSTS`) | answer `/health/` before Host validation; tested |
| Pushes didn't redeploy | deploy list unchanged after push (repos linked by URL) | trigger deploys explicitly |
| Render assigned suffixed service names | create-service response | updated the `/api` rewrite, allowed hosts and CORS origin |

## Remaining uncertainty

- **Hosted cookies**: resolved by proxying `/api` through the UI host; verified the cookie is
  `HttpOnly; Secure; SameSite=Lax` and first-party, and the hosted Playwright run passed. Behaviour in
  every browser (e.g. older Safari) was not individually tested.
- **Free-tier hosting**: cold starts after idle; the free database expires on 29 Dec 2026.
- **Evaluator environment**: tested on Windows with Node 24 and Python 3.11. Other OS/Node versions
  ≥ 20.19 are expected to work but were not run.
- **Concurrency on SQLite vs PostgreSQL**: correctness relies on database constraints (tested on
  both); behaviour under heavy real concurrency was not load-tested.
- **Polling load**: fine for a handful of users; not measured at scale.
- I reviewed the generated code and can explain its structure and decisions, but parts were
  written by the agent; I expect to walk through and modify them in follow-up interviews.
