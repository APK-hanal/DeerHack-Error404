# Surplus Matcher

Surplus Matcher connects surplus food from restaurants, bakeries, and markets with community kitchens and shelters across Kathmandu, Nepal. Donors publish safe-to-pick-up listings; verified receiver organizations claim them; completed pickups are recorded as measurable community and environmental impact.

## Architecture

- **FastAPI + SQLAlchemy + SQLite** in [`backend/`](./backend): authenticated REST API, food listings and claims, safety checks, matching, notifications, audit history, and impact reporting. SQLite data is stored in `backend/surplus_matcher.db`.
- **Next.js App Router + TypeScript + Tailwind CSS** in [`frontend/`](./frontend): responsive live feed, interactive Leaflet map, donor workspace, claims, impact, and administrator views. Its `/api/*` rewrite proxies to FastAPI so the httpOnly auth cookie stays same-origin.
- **Leaflet + OpenStreetMap**: maps Kathmandu listings using color-coded markers.
- **GitHub Pages static demo** in [`index.html`](./index.html): a self-contained, interactive demo using seeded Kathmandu data in the browser's `localStorage`; it does not require the API or a build step.

## Run locally

Create the Python environment and install the project dependencies once:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
cd frontend && npm install && cd ..
```

Then start both services from the repository root:

```bash
./start.sh
```

The script seeds the demo database, starts FastAPI on <http://localhost:8000>, and starts Next.js on <http://localhost:3000>. Press Ctrl+C to stop both.

To run the backend tests:

```bash
cd backend
.venv/bin/python -m pytest -v
```

The API is available at <http://localhost:8000/api>; interactive OpenAPI docs are at <http://localhost:8000/docs>.

## Matching and impact

The receiver match score is a weighted 0–100 score:

| Factor | Weight | Scoring |
| --- | ---: | --- |
| Urgency | 30% | Decreases linearly from 100 to 0 over 24 hours remaining |
| Distance | 25% | Decreases linearly to 0 at the selected radius; 0 outside it |
| Capacity fit | 20% | 100 when capacity fits the listing, otherwise proportional to capacity |
| Category match | 15% | 100 when accepted; 0 when it does not match a non-empty preference list |
| Past reliability | 10% | Completed pickups divided by claims; new receivers start at 70/100 |

Listing quantity is converted to estimated kilograms using `kg × 1.0`, `portions × 0.4`, `trays × 3.0`, `loaves × 0.5`, and `liters × 1.0`. Impact estimates use **2 meals per kilogram** and **2.5 kg CO₂e avoided per kilogram rescued**. These are directional estimates, not measured outcomes.

## Demo accounts

The local API seed and static demo share the password **`password123`** for all demo accounts:

| Role | Email | Organization / location |
| --- | --- | --- |
| Admin | `admin@surplusmatcher.np` | Surplus Matcher, Lazimpat |
| Donor | `donor1@surplusmatcher.np` | Yak & Yeti Banquet Kitchen, Durbar Marg |
| Donor | `donor2@surplusmatcher.np` | Roadhouse Artisan Bakery, Jhamsikhel |
| Donor | `donor3@surplusmatcher.np` | Boudha Organic Mart, Boudha |
| Verified receiver | `receiver1@surplusmatcher.np` | Patan Community Kitchen, Patan |
| Verified receiver | `receiver2@surplusmatcher.np` | Bal Mandir Children's Shelter, Naxal |
| Unverified receiver | `receiver3@surplusmatcher.np` | Kirtipur Youth Relief, Kirtipur |

The static GitHub Pages demo provides one-click account switching and persists demo actions locally. Use **Reset Demo Data** in the page to restore the original listings, claims, and impact totals.