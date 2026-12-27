# 1. Software requirements specification

> Rebuilt on 26 December 2026 from `PA2_Report.docx`, because the original file was not in the repository. The tables are copied from the report. The Test and Backlog columns are derived from Tables 8 and 9 there.

Astana City Map shows four city services on one map: free parking places, hazard reports, wind alerts and events. Citizens send hazard reports and events, and an administrator checks them before they become public.

## Scope

| In scope | Out of scope since PA2 |
|---|---|
| Parking, hazards, wind alerts, events, moderation, accounts | Parking reservation, lost and found, the 30-minute forecast |

The October documents (`docs/06-requirements-specification.md`, `docs/07-architecture.md`) describe the earlier scope. Where they differ from this file, this file is right.

## Roles

- **Visitor**, no account: sees public data only.
- **Citizen**: everything a visitor can do, sends hazard reports and events, follows the status of their own reports.
- **Administrator**: moderates reports and events, calibrates cameras, sets the wind threshold.

There is no separate staff or moderator role.

## Functional requirements

Priorities: M must, S should, C could.

| ID | Pr. | Requirement | Acceptance criterion | Test | Backlog |
|---|---|---|---|---|---|
| FR-01 | M | The map shows parking lots, approved hazards, approved events and the active weather alert. Each layer can be switched on and off. | All seeded records appear within 10 m of their stored coordinates. Switching one layer does not change the others. | AT-01 | PB-03, PB-05 |
| FR-02 | M | A lot card shows free places, capacity, status, source and time of the last reading. Status is free from 30%, filling from 10%, full below 10%. | Shares of 30, 29, 10 and 9% give free, filling, filling and full. | AT-02 | PB-09 |
| FR-03 | M | The system counts the free places of a lot from a camera frame and a map of its slots. | One frame returns one JSON record with free places, capacity, confidence and time. | AT-03 | PB-06, PB-08 |
| FR-04 | M | A reading older than 10 minutes is marked as outdated and is not shown as the current number. | A 10-minute-old reading is shown. A 14-minute-old one is marked "Data outdated". | AT-04 | PB-09 |
| FR-05 | S | The user filters lots by status and sees the occupancy of the current day. | The filter returns exactly the matching lots. The chart equals the stored readings. | AT-05 | PB-09 |
| FR-06 | M | The administrator calibrates a new camera with up to 10 labelled frames before its data become public. | A camera without calibration cannot be activated. After calibration NFR-01 holds on later frames. | AT-06 | PB-08 |
| FR-07 | M | A citizen reports a hazard with a category, a point on the map, a description and an optional photo. | A report without a location or description is rejected with a message. A valid one is saved as pending. | AT-07 | PB-10 |
| FR-08 | M | Pending and rejected reports and events are never public. | Public endpoints return approved records only. A request for a pending record by ID returns 404. | AT-08 | PB-03, PB-11 |
| FR-09 | M | The administrator approves or rejects reports and events, and can withdraw an approved one. | Decision, moderator and time are stored. An approved record is public within 5 s. | AT-09 | PB-11 |
| FR-10 | M | A citizen sees the status of their own reports. | The new status is visible within 5 s after the decision. | AT-10 | PB-10 |
| FR-11 | S | The user filters hazards by category and severity. | The filter returns exactly the matching reports. | AT-11 | PB-10 |
| FR-12 | C | The system suggests a hazard category from text in Kazakh, Russian or English. The citizen can change it. | Macro-F1 on held-out texts is higher than for keyword rules. | AT-12 | PB-20 |
| FR-13 | M | The system raises a wind alert when forecast gusts reach the threshold (15 m/s by default, set by the administrator). | Recorded forecasts with 14.9, 15.0 and 17.0 m/s give no alert, an alert and an alert. | AT-13 | PB-12 |
| FR-14 | M | An alert shows its start time, source, update time and safety guidance. | All four fields are shown. If the last forecast is older than 3 h, the page says that no forecast is available. | AT-14 | PB-12 |
| FR-15 | M | Approved events are listed and shown on the map with place, date, time and an indoor or outdoor mark. | Every approved event of the next 30 days is present with all fields. | AT-15 | PB-13 |
| FR-16 | S | A citizen submits an event. It goes to moderation. | An event that ends before it starts is rejected. A valid one is saved as pending. | AT-16 | PB-13 |
| FR-17 | S | An outdoor event that overlaps a wind alert gets a warning. | The outdoor test event has the warning, the indoor one at the same time does not. | AT-17 | PB-13 |
| FR-18 | M | Users register, sign in and have one of two roles, citizen or administrator. A visitor without an account sees public data only. | Administrator endpoints return 401 to visitors and 403 to citizens. | AT-18 | PB-04 |
| FR-19 | S | The REST API has generated OpenAPI documentation. | The documentation page lists every endpoint. | AT-19 | PB-13 |

## Non-functional requirements

| ID | Pr. | Attribute | Requirement and acceptance criterion | Test | Backlog |
|---|---|---|---|---|---|
| NFR-01 | M | Accuracy | On a calibrated camera the mean error is at most 5% of lot capacity, and the status is right in at least 90% of frames. | NT-01 | PB-06, PB-15 |
| NFR-02 | M | Performance | Map and list endpoints answer in 300 ms (median) and 1 s (95th percentile) with 50 concurrent users. | NT-02 | PB-16 |
| NFR-03 | S | Freshness | A camera frame becomes a number on the map within 60 s. | NT-03 | PB-15 |
| NFR-04 | M | Usability | The mean SUS score is above 68 with at least 15 participants. | NT-04 | PB-17 |
| NFR-05 | S | Layout | All pages work at a width of 360 px without horizontal scrolling. | NT-05 | PB-05 |
| NFR-06 | M | Security | Passwords are hashed, input is validated, roles are checked on the server, traffic uses HTTPS. | NT-06 | PB-04, PB-19 |
| NFR-07 | M | Privacy | Camera frames are deleted after counting. Photo metadata are removed. Report authors are not public. Account data stay in Kazakhstan. | NT-07 | PB-19 |
| NFR-08 | M | Transparency | Every number or alert made by a model or a rule is labelled as automatic, with its source and time. | NT-08 | PB-19 |
| NFR-09 | M | Reliability | If the camera worker or the weather provider stops, all other functions keep working. | NT-09 | PB-12 |
| NFR-10 | S | Maintainability | Every pull request runs all tests. Backend line coverage is at least 60%. | NT-10 | PB-02, PB-14 |
| NFR-11 | S | Languages | The interface is available in Kazakh, Russian and English. | NT-11 | PB-18 |

## Standards check

| Source | Applied to | Result |
|---|---|---|
| ISO/IEC/IEEE 29148 [1], 5.2.5: singular, verifiable, unambiguous | FR-04 has one rule, and AT-04 checks both sides of the limit. FR-02 names exact limits, the October text only said "current free places". | Applied |
| 29148, 5.2.8: requirement attributes | Every requirement has an ID, priority, criterion and test. The source is given only for groups. | Partly |
| 29148: separate stakeholder and system specifications | One SRS is enough for one product and three people. | Not applicable |
| ISO/IEC/IEEE 42010 [2]: stakeholders, concerns, views | Context, functional, information, runtime and deployment views. Each answers a named concern (Table 4). | Applied |
| 42010, 5.2.12: decisions and rationale | ADR-001 to ADR-004. | Applied |
| Law of Kazakhstan No. 94-V on personal data [3] | Consent at registration, account data stored in Kazakhstan, no decision about a person made only by a machine: FR-09, NFR-07. | Applicable |
| Law of Kazakhstan No. 230-VIII on AI [4] | Users are told that a number comes from an AI system: NFR-08. | Applicable |

## Open points

1. User needs are still assumptions. No interview has been recorded yet, three to five are planned for week 5 (PB-07).
2. FR-11 filters hazards by severity, but FR-07 does not say who sets it. The old prototype gave every citizen report "Medium". Decision in stage 2: the administrator sets the severity with the approval, "Medium" is the default.
3. NFR-01 is not yet safe on a new camera. See `poc/parking-occupancy/README.md`.
4. The list of national requirements still has to be confirmed with the supervisor (PB-01).
