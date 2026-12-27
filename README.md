# Astana City Map

Intelligent GIS-based urban services platform for Astana: free parking places, hazard reports, wind alerts and events on one map. Capstone project of Arlan Aidarov, Ramazan Ashirbek and Kairat Bulatov. Supervisor: Algys Saltanat, Astana IT University.

## State of the prototype

| Stage | Content | State |
|---|---|---|
| 0 | Docker Compose, database, health check, CI | code written, not yet started in Docker |
| 1 | Parking from the camera to the map, new interface | not started |
| 2 | Hazards, accounts, moderation | not started |
| 3 | Weather | not started |
| 4 | Events | not started |
| 5 | Preparation for the demo | not started |

The interface in `src/` is still the October prototype. All its numbers, alerts and events are invented, and it does not use the API. Do not treat it as real parking or safety information.

## Start

You need Docker with Compose.

1. Copy `.env.example` to `.env` and change `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD`.
2. Run:

```bash
docker compose up --build
```

3. Open http://localhost:8080. The health check is at http://localhost:8080/api/health and answers `{"status": "ok", "database": "ok"}`.

If port 8080 is taken, change `WEB_PORT` and `DJANGO_CSRF_TRUSTED_ORIGINS` in `.env`.

| Service | Job |
|---|---|
| `web` | nginx: the client and the way to the API under `/api/` |
| `api` | Django, applies the migrations at the start |
| `worker` | timer jobs, none before stage 1 |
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
poc/parking-occupancy/   counts free places from a camera frame, no Django inside
src/                     React client
database/                data model from PA2 and the test of its rules
docs/pa2/                requirements, architecture, decisions, test plan
docs/explain/            how each stage works, in Russian
docs/ai-log.md           how AI was used
```

The migrations in `backend/*/migrations` are the main source of the database schema. `docs/06-requirements-specification.md` and `docs/07-architecture.md` describe the October scope, `docs/pa2` replaces them.
