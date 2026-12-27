# 3. Architecture

> Rebuilt on 26 December 2026 from `PA2_Report.docx`, because the original file was not in the repository. The figures are the ones from the report. The API list is only partly in the report, so the last column says where each address comes from.

The web client gets all data from one REST API. Two workers run on a timer. One turns camera frames into numbers, the other checks the wind forecast. Everything is stored in one PostGIS database, so an event, an alert and a parking lot can be compared by place and time.

## Views

| Figure | Question it answers | Alternative considered |
|---|---|---|
| [1. Context](diagrams/01-context.png) | What is outside our control: cameras, map tiles, forecast | City data portal as a source, no confirmed access |
| [2. Use cases](diagrams/02-use-cases.png) | Who can do what | A separate moderator role, not needed for this size |
| [3. Components](diagrams/03-components.png) | Which part of the code does what | Microservices, too much work for three people |
| [4. Data model](diagrams/04-data-model.png) | What is stored and what is public | A separate database for each service, then FR-17 needs extra exchange |
| [5. Camera to map](diagrams/05-camera-to-map.png) | How old a number on the map can be | Push over WebSocket, not needed for 5-minute data |
| [6. Deployment](diagrams/06-deployment.png) | Where personal data are | Foreign cloud, conflicts with NFR-07 |
| [7. Moderation states](diagrams/07-moderation-states.png) | When a report becomes public | Publish at once, see ADR-003 |

## Components

| Component | Job | Code |
|---|---|---|
| Web client | Map, lists, forms, administrator pages | `src/` |
| API | Accounts, parking, hazards, events, moderation, weather | `backend/` (stage 0) |
| Occupancy worker | Every 5 minutes: frame, slots, free places, delete the frame | `backend/` calls `poc/parking-occupancy/` |
| Weather worker | Every 30 minutes: forecast, wind rule, alert | `backend/` |
| Database | PostgreSQL with PostGIS | `database/`, later Django migrations |
| Photo storage | Photos of reports, closed until the report is approved | folder on the server |

![Components](diagrams/03-components.png)

## Data

![Data model](diagrams/04-data-model.png)

`database/schema.sql` is the full model, and `database/smoke_test.sql` checks the rules that the database keeps by itself:

- a new report or event is `pending` and is not in `public_hazard` or `public_event`
- the public views have no author and no photo path
- a camera without calibration cannot be active
- a decision belongs to exactly one report or one event
- an event cannot end before it starts

Fields added to Figure 4, because the requirements need them: `app_user.consented_at` (the consent at registration, law No. 94-V), `city_event.place` (FR-15), `weather_alert.updated_at` (FR-14), `camera.feed` and `camera.feed_address` (where the frames come from: a folder of a real camera or a recording). The migrations add two more tables: `weather_setting` with the wind threshold (FR-13) and `weather_forecast` with the last forecast and its load time (FR-14).

## From a camera frame to the map

![Camera to map](diagrams/05-camera-to-map.png)

A reading older than 10 minutes comes from the API as `"free": null, "status": "outdated"`, so the client cannot show an old number by mistake.

```json
{"outdated_after_minutes": 10,
 "lots": [{"id": 1, "name": "Khan Shatyr lot", "lat": 51.1325, "lng": 71.4036, "capacity": 120, "free": 42,
           "status": "free", "source": "camera", "observed_at": "2027-01-15T12:05:00+05:00", "age_minutes": 3}]}
```

The report shows only the lot itself. The place, the age and the limit were added in stage 1: the client needs them to draw the marker and to mark a number as outdated when the connection is lost.

`source` is `camera` for a real Astana camera and `demo` for recorded or invented data.

## API

| Method and path | Who | Purpose | FR | Origin |
|---|---|---|---|---|
| `GET /api/health` | all | The API and the database answer | - | prototype brief |
| `GET /api/parking/lots` | all | Lots with the last reading | 01-05 | report |
| `GET /api/parking/lots/{id}/history` | all | Readings of the current day | 05 | prototype brief |
| `PUT /api/cameras/{id}/calibration` | administrator | Slot map and up to 10 labelled frames | 06 | report |
| `GET /api/hazards` | all | Approved reports, filters by category and severity | 01, 11 | proposed |
| `GET /api/hazards/{id}` | all | One approved report, otherwise 404 | 08 | proposed |
| `GET /api/hazards/{id}/photo` | all | The photo of an approved report. Its author and an administrator also see it before the approval | 07, 08 | prototype brief |
| `POST /api/hazards` | citizen | Send a report, it becomes pending | 07 | report |
| `GET /api/hazards/mine` | citizen | Own reports with status | 10 | proposed |
| `GET /api/events` | all | Approved events with the wind warning | 15, 17 | report |
| `POST /api/events` | citizen | Send an event, it becomes pending | 16 | proposed |
| `GET /api/moderation/queue` | administrator | Pending reports and events | 09 | proposed |
| `GET /api/moderation/decisions` | administrator | The last 50 decisions | 09 | prototype brief |
| `POST /api/moderation/decisions` | administrator | Approve, reject or withdraw. 409 if the status does not fit any more | 09 | report |
| `GET /api/weather` | all | Active alert, or that no forecast is available | 13, 14 | proposed |
| `PUT /api/weather/threshold` | administrator | Set the wind threshold | 13 | proposed |
| `POST /api/auth/register`, `/login`, `/logout` | all | Accounts with a session | 18 | proposed |
| `GET /api/auth/me` | all | Who is signed in | 18 | proposed |
| `GET /api/docs` | all | Generated documentation | 19 | proposed |

Errors use the field name as the key. A report without a location returns 400 and `{"location": ["Choose a point on the map."]}`. On administrator addresses a visitor gets 401 and a citizen gets 403.

## Moderation

![Moderation states](diagrams/07-moderation-states.png)

## Deployment

![Deployment](diagrams/06-deployment.png)

Docker Compose on one server in Kazakhstan runs `web` (nginx), `api` (Django), `worker` (timer jobs) and `db` (PostGIS). The client and the API share one domain, so the session cookie works without tokens in the browser.

## Decisions

- [ADR-001](adr/001-django-rest-framework.md): Django REST Framework for the API
- [ADR-002](adr/002-pretrained-features-with-calibration.md): pretrained features with calibration for each camera
- [ADR-003](adr/003-nothing-public-before-approval.md): nothing is public before approval
- [ADR-004](adr/004-wind-rule-on-the-server.md): wind rule on the server
