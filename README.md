# Astana City Map

Intelligent GIS-based urban services platform for Astana: free parking places, hazard reports, wind alerts and events on one map. Capstone project of Arlan Aidarov, Ramazan Ashirbek and Kairat Bulatov. Supervisor: Algys Saltanat, Astana IT University.

## State of the prototype

| Stage | Content | State |
|---|---|---|
| 0 | Docker Compose, database, health check, CI | works, checked in CI |
| 1 | Parking from the camera to the map, new interface | works |
| 2 | Hazards, accounts, moderation | works |
| 3 | Weather | not started |
| 4 | Events | not started |
| 5 | Preparation for the demo | not started |

**The parking numbers are a demo.** They are counted by our model on CNRPark recordings of a car park in Italy (July 2015), and the points stand on the map of Astana. The interface marks them as "Demo data". Do not use them to look for a real parking place.

The hazard reports of the demonstration are examples, their text begins with "Example". Events and weather are not connected yet, their tabs say so.

## Start

You need Docker with Compose.

1. Copy `.env.example` to `.env` and change `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD`.
2. Run:

```bash
docker compose up --build
```

3. Open http://localhost:8080. The health check is at http://localhost:8080/api/health and answers `{"status": "ok", "database": "ok"}`.

4. Load the recorded frames once (37 MB) and create the demo lots. Repeat the second command before every demo, it gives a fresh history of the day:

```bash
docker compose exec worker python -m occupancy.dataset
docker compose exec api python manage.py seed_demo
```

For the hazard reports set `DEMO_PASSWORD` in `.env` before `docker compose up`. Then `seed_demo` also creates `citizen@example.test` and `admin@example.test` with this password and four example reports. The administrator screen is at http://localhost:8080/moderation.

On a real server leave `DEMO_PASSWORD` empty, set `DJANGO_HTTPS_ONLY=true` and create the first administrator with a command. It asks for the password:

```bash
docker compose exec api python manage.py create_admin name@example.org
```

The worker reads the cameras every 5 minutes. For a live demo set `OCCUPANCY_INTERVAL_SECONDS=20` in `.env`. The page asks for new numbers every 15 seconds.

If port 8080 is taken, change `WEB_PORT` and `DJANGO_CSRF_TRUSTED_ORIGINS` in `.env`.

| Service | Job |
|---|---|
| `web` | nginx: the client and the way to the API under `/api/` |
| `api` | Django, applies the migrations at the start |
| `worker` | every 5 minutes: one frame of every camera becomes a number |
| `db` | PostgreSQL 16 with PostGIS 3.4 |

## Tests

```bash
# backend, in Docker
docker compose run --rm api python -m pytest

# database rules on the migrated database
docker compose exec -T db psql -U astana -d astana -v ON_ERROR_STOP=1 < database/smoke_test.sql

# client, needs Node.js 22
npm ci
npm test

# main scenario in a browser, needs the running system with demo data
npx playwright install chromium
DEMO_PASSWORD=the-password-from-.env npm run e2e

# parking model, needs Python 3.12
cd poc/parking-occupancy
pip install -r requirements.txt
python -m pytest
```

CI runs all of them on every pull request (`.github/workflows/ci.yml`).

## Where things are

```text
backend/                 Django: API, models, migrations, worker
backend/core/limits.py   every limit of the project
backend/parking/         frame sources, reading of a camera, parking API
backend/accounts/        registration, sign-in, roles
backend/hazards/         reports and photos
backend/moderation/      review queue and decisions
poc/parking-occupancy/   counts free places from a camera frame, no Django inside
e2e/                     main scenario in a browser (Playwright)
src/                     React client, texts in src/i18n, design variables in src/styles/tokens.css
prototype/design/        approved mockup, pictures in prototype/screens/
database/                data model from PA2 and the test of its rules
docs/pa2/                requirements, architecture, decisions, test plan
docs/explain/            how each stage works, in Russian
docs/ai-log.md           how AI was used
```

The migrations in `backend/*/migrations` are the main source of the database schema. `docs/06-requirements-specification.md` and `docs/07-architecture.md` describe the October scope, `docs/pa2` replaces them.
