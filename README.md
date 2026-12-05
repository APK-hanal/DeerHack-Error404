# Surplus Matcher — Technical Audit & Deployment Report

**Audit scope:** repository files present at the time of review
**Project shape:** standalone static demo plus a separate Next.js/FastAPI application

## Executive summary

This repository contains two independent ways to run Surplus Matcher:

1. The repository-root [`index.html`](./index.html) is a self-contained, static demonstration. It uses seeded browser data and persists changes to the visitor's `localStorage`. It does not call FastAPI or a database.
2. [`start.sh`](./start.sh) starts the Next.js app in [`frontend/`](./frontend/) and the FastAPI app in [`backend/`](./backend/). In this mode, the API persists data with SQLAlchemy. If no database URL is supplied, it creates a local SQLite database.

The root HTML page is not wired to the Next.js/FastAPI stack. Running the root page and running `start.sh` therefore show separate applications with separate data. The full-stack implementation has no Supabase integration, OAuth provider, production environment template, database migration system, or configured real SMS service.

## 1. System architecture and end-to-end flow

### Repository map

| Path | Responsibility |
|---|---|
| [`index.html`](./index.html) | Standalone static demo: HTML/CSS/JavaScript, seeded actors and listings, ranking, simulated claims, map, admin controls, and local persistence. |
| [`start.sh`](./start.sh) | Starts the backend seed step, Uvicorn on port 8000, and Next.js development server on port 3000. Requires dependencies and the backend virtual environment to have been installed first. |
| [`frontend/src/app/`](./frontend/src/app/) | Next.js App Router entry point and global styling. `page.tsx` mounts the client-side application. |
| [`frontend/src/components/`](./frontend/src/components/) | React views for feed/map, donor operations, claims and notifications, impact reporting, admin verification, and authentication. |
| [`frontend/src/lib/api.ts`](./frontend/src/lib/api.ts) | Typed browser API client. Calls relative `/api/...` endpoints with cookie credentials. |
| [`frontend/next.config.ts`](./frontend/next.config.ts) | Rewrites `/api/*` to the hardcoded backend URL `http://127.0.0.1:8000/api/*`. |
| [`backend/app/main.py`](./backend/app/main.py) | FastAPI application, CORS middleware, router registration, health endpoint, and SQLAlchemy table creation at startup. |
| [`backend/app/routers/`](./backend/app/routers/) | Auth, listings and claims, pickup confirmation, notifications, impact summary, and admin endpoints. |
| [`backend/app/models.py`](./backend/app/models.py) | SQLAlchemy models for users, listings, claims, impact, notifications, and audit events. |
| [`backend/app/services/`](./backend/app/services/) | Matching/ranking, freshness and safety validation, impact calculations, audit records, and notifications. |
| [`backend/seed.py`](./backend/seed.py) | Inserts or updates demo users, listings, and historical rescues. All seeded accounts share a demo password. |
| [`backend/tests/`](./backend/tests/) | Focused tests for matching, unit/impact calculations, freshness, and food-safety validation. |

### Full-stack request flow

1. The Next.js page mounts `SurplusApp`, checks the current session via `GET /api/auth/me`, and loads each view through the API client. The Next.js rewrite proxies these requests to FastAPI.
2. Login and registration are handled by FastAPI. Passwords are bcrypt-hashed; successful login/registration returns an HTTP-only JWT cookie. Self-registration accepts donor and receiver roles; administrators are supplied by the demo seed, not public registration.
3. Donors create listings with quantity/unit, dates, a preset pickup location, and three required safety attestations: safe temperature, sealed/safe packaging, and allergen labeling. The backend validates the attestations and pickup/best-before timing, calculates estimated kilograms, and records the listing and audit event.
4. The live feed requests listings for a center/radius and optional category. The API computes freshness from the earlier of `best_before` and `pickup_end`, calculates distance using Haversine, applies a weighted score, and sorts available listings before other visible statuses, urgent listings before non-urgent listings, then by match score.
5. A verified receiver accepts the transport/safety disclaimer and claims a quantity. The API checks role, verification, listing state, expiry, and quantity; it changes the listing from available to claimed, creates a pending claim with a four-digit code, and records notifications/audit data.
6. At handover, the listing donor (or an admin) submits the pickup code and confirmed weight. A correct code completes the claim, marks the listing picked up, increments receiver completion counts, writes an impact record, and records notifications/audit data.
7. The impact endpoint aggregates persisted rescues. Its displayed estimates use 0.5 kg per meal and 2.5 kg CO₂e per rescued kilogram. Notification delivery includes in-app records and an `sms_mock` record only; there is no real SMS provider.

### User roles and matching

The backend role enum defines `donor`, `receiver`, `admin`, and `volunteer`. The active product flows are donor, receiver, and admin. Volunteer pickup is only a request flag on a claim; there is no volunteer account workflow or dispatch integration.

Matching weights are defined in [`backend/app/services/matching.py`](./backend/app/services/matching.py) and mirrored in the static demo:

| Factor | Weight | Basis |
|---|---:|---|
| Urgency | 30% | Remaining time normalized over 24 hours. |
| Distance | 25% | Haversine distance scaled against the requested radius. |
| Capacity fit | 20% | Full score if listing weight is within receiver daily capacity; otherwise proportional. |
| Category match | 15% | Full score for an accepted category; zero for a non-accepted category. |
| Past reliability | 10% | Completed pickups / total claims; defaults to 70% for a receiver without claims. |

The score is returned with its factor breakdown for display. If a location origin is unavailable to the API request, it does not calculate a personalized match breakdown.

### Root static demo flow

The root HTML has its own embedded seed users, listings, claims, and two historical rescues. “Demo Accounts” changes the locally stored active persona rather than authenticating with the backend. Donor posting, receiver verification, pickup-code confirmation, audit entries, notifications, and impact changes mutate one JavaScript state object and save it under `surplusMatcherStaticDemoV1` in browser `localStorage`. Its notification/SMS and account-security behavior is illustrative only.

Both apps use Leaflet/OpenStreetMap for maps, but have separate frontend implementations. The root page additionally loads Tailwind, fonts, Leaflet, and Lenis from external CDNs.

## 2. Current persistence mode

| Entry point | Runtime and persistence |
|---|---|
| Open or host root [`index.html`](./index.html) | Static/mock demo. Seeded data and all edits live in that browser's `localStorage`. No FastAPI, SQLite, PostgreSQL, or Supabase requests are made. |
| Run [`start.sh`](./start.sh) | Next.js frontend → FastAPI API → SQLAlchemy database. Default database is SQLite at `backend/surplus_matcher.db`; set `DATABASE_URL` to use another SQLAlchemy-supported database. |

The API creates tables using `Base.metadata.create_all()` when it starts. This supports a fresh local database, but is not a substitute for versioned schema migrations when deploying schema changes. The current startup script seeds demo users and records before starting the API.

## 3. Missing credentials and unfilled configurations

The workspace scan found no `.env`, `.env.example`, Docker Compose/Dockerfile, or deployment manifest. The backend looks specifically for `backend/.env`, which is currently absent. No API keys, OAuth client credentials, or Supabase credentials are configured or used.

| Setting or value | Current state | Before deployment |
|---|---|---|
| `DATABASE_URL` | Not set in a checked-in environment file. Backend falls back to local SQLite at `backend/surplus_matcher.db`. | Set explicitly for the target database. PostgreSQL needs a driver installed; it is not in [`backend/requirements.txt`](./backend/requirements.txt). |
| `JWT_SECRET_KEY` | Defaults to the literal `change-this-secret-before-deployment` in [`backend/app/config.py`](./backend/app/config.py). | Set a unique, high-entropy secret outside source control. Do not deploy with the fallback. |
| `JWT_ALGORITHM` | Defaults to `HS256`. | `HS256` is the current supported/default choice; keep any token consumers aligned if changed. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Defaults to `60`. | Choose a production session lifetime. |
| `CORS_ORIGINS` | Defaults to `http://localhost:3000` in [`backend/app/main.py`](./backend/app/main.py). | Set the exact trusted browser origin(s), including scheme and hostname. |
| API proxy target | Hardcoded as `http://127.0.0.1:8000` in [`frontend/next.config.ts`](./frontend/next.config.ts). | Update the rewrite for the deployed API service. There is no `API_BASE_URL` setting currently. |
| Auth cookie | `secure=False` is hardcoded in [`backend/app/auth.py`](./backend/app/auth.py). | Enable the `Secure` flag for HTTPS production; also review cookie domain/SameSite behavior for the chosen topology. |
| Seed/demo credentials | [`backend/seed.py`](./backend/seed.py) seeds admin, donor, and receiver accounts with shared password `password123`; the login UI advertises it. | Do not seed demo accounts in production. Remove/disable demo-account UI and rotate/remove any seeded demo accounts before exposure. |
| Frontend hostnames | Local development references include `localhost:3000` and `127.0.0.1:8000`. | Replace local backend routing and CORS values with deployment-specific service/origin values. |
| External map/assets | Root demo uses public CDNs; Next.js map uses OpenStreetMap tile URLs. | Ensure clients can reach these services or configure approved/self-hosted alternatives and respect their usage policies. |

`SECRET_KEY`, OAuth credentials, and third-party API keys do not appear as active integrations under other names. Supabase is not referenced as a configured service; PostgreSQL could be selected via SQLAlchemy, but no Supabase-specific integration exists.

## 4. Deployment and activation checklist

### A. Run the full stack locally (SQLite)

Run from the repository root. This sequence installs the currently declared dependencies, writes a local backend environment file with a generated signing secret, seeds demo data, and starts the development services:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
cd frontend
npm ci
cd ..
```

Create `backend/.env` (ignored by Git) with the local settings:

```bash
cd backend
cat > .env <<EOF
DATABASE_URL=sqlite:///$PWD/surplus_matcher.db
JWT_SECRET_KEY=$(python -c 'import secrets; print(secrets.token_hex(32))')
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=http://localhost:3000
EOF
cd ..
```

Start both services:

```bash
./start.sh
```

Open `http://localhost:3000`. The API is available at `http://localhost:8000`; check `http://localhost:8000/api/health`. `start.sh` runs the Next.js **development** server and invokes `backend/seed.py` on each launch. Demo logins use `password123`. To run only the static presentation, open `index.html` in a browser; it does not need these services.

### B. Use PostgreSQL instead of SQLite

The models use SQLAlchemy and can use PostgreSQL, but the current requirements do not include a PostgreSQL driver. Add/install Psycopg 3 before setting a PostgreSQL URL:

```bash
backend/.venv/bin/python -m pip install "psycopg[binary]"
```

Add `psycopg[binary]` to `backend/requirements.txt` for repeatable deployment installs, then set the backend environment (prefer a secret manager in hosted environments):

```dotenv
DATABASE_URL=postgresql+psycopg://surplus_app:<URL_ENCODED_PASSWORD>@<DB_HOST>:5432/surplus_matcher
JWT_SECRET_KEY=<GENERATED_RANDOM_SECRET>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
CORS_ORIGINS=https://<FRONTEND_HOST>
```

Create the database and least-privilege application user in PostgreSQL first. Ensure the password is URL-encoded if it contains URL-reserved characters. The API creates missing tables on startup, but does not migrate existing schemas. For local `start.sh` use, the API URL still needs to be reachable from the backend process.

### C. Production activation blockers

Before exposing the full stack publicly:

1. Set `DATABASE_URL` to the production database, install the matching driver, and adopt a schema migration workflow.
2. Set `JWT_SECRET_KEY` to a generated secret in the hosting platform's secret manager; do not use the code default or commit a real secret.
3. Update [`frontend/next.config.ts`](./frontend/next.config.ts) so the `/api/*` rewrite targets the production-reachable backend service. The current `127.0.0.1` destination is local-only and not environment-configurable.
4. Set `CORS_ORIGINS` to the exact production frontend origin. If browser traffic is always same-origin through the Next.js rewrite, keep that deployment topology consistent.
5. Change the auth cookie to `secure=True` in HTTPS production and review the cookie/session policy.
6. Remove demo seeding and public demo login affordances; disable `start.sh` for production because it runs `next dev` and reseeds demo records.
7. Configure HTTPS, monitoring, backups, database lifecycle, and a real notification provider if SMS/email delivery is required. No such provider is currently implemented.

For a production-like frontend process, build and run Next.js with `npm run build` and `npm run start` in `frontend/`, while running Uvicorn as a separately managed backend service. The frontend rewrite must be changed before deployment; `npm run start` alone does not make the local API destination production-ready.

## Audit notes

- The report describes repository configuration and code paths; it does not claim that a public deployment or external database has been inspected.
- Backend tests cover matching/safety helpers but not end-to-end authentication, database migrations, or production deployment.
- The repository's root `index.html` had pre-existing uncommitted changes at audit time; it was inspected as-is and not modified for this report.
