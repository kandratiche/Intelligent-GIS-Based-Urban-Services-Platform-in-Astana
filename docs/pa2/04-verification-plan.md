# 4. Verification and evaluation plan

> Rebuilt on 26 December 2026 from `PA2_Report.docx`, because the original file was not in the repository. AT-01 checks FR-01, NT-01 checks NFR-01, and so on, so the test conditions are the acceptance criteria from the SRS.

## Metrics and baselines

| Question | Metric | Baseline | Target |
|---|---|---|---|
| Are the parking numbers right? | Error in free places, share of right statuses, balanced accuracy | Edge rule with the same calibration frames | NFR-01 and better than the rule |
| Are wind alerts correct? | Decisions on recorded forecasts | A person with the same threshold | All correct |
| Is the API fast enough? | Median and 95th percentile | Limits in NFR-02 | 300 ms and 1 s |
| Is the map easier to use? | SUS [8], task success, task time | The same tasks with the user's usual tools | SUS above 68, higher success, less time |
| Do the functions work? | Passed tests AT-01 to AT-19 | None | All M tests pass |

## Acceptance tests

| Test | Pr. | What has to be true | Prototype stage |
|---|---|---|---|
| AT-01 | M | All seeded records appear within 10 m of their stored coordinates. Switching one layer does not change the others. | not assigned |
| AT-02 | M | Shares of 30, 29, 10 and 9% give free, filling, filling and full. | 1 |
| AT-03 | M | One frame returns one JSON record with free places, capacity, confidence and time. | 1 |
| AT-04 | M | A 10-minute-old reading is shown. A 14-minute-old one is marked "Data outdated". | 1 |
| AT-05 | S | The filter returns exactly the matching lots. The chart equals the stored readings. | 1 |
| AT-06 | M | A camera without calibration cannot be activated. After calibration NFR-01 holds on later frames. | not assigned |
| AT-07 | M | A report without a location or description is rejected with a message. A valid one is saved as pending. | 2 |
| AT-08 | M | Public endpoints return approved records only. A request for a pending record by ID returns 404. | 2 |
| AT-09 | M | Decision, moderator and time are stored. An approved record is public within 5 s. | 2 |
| AT-10 | M | The new status is visible within 5 s after the decision. | 2 |
| AT-11 | S | The filter returns exactly the matching reports. | 2 |
| AT-12 | C | Macro-F1 on held-out texts is higher than for keyword rules. | not planned |
| AT-13 | M | Recorded forecasts with 14.9, 15.0 and 17.0 m/s give no alert, an alert and an alert. | 3 |
| AT-14 | M | All four fields are shown. If the last forecast is older than 3 h, the page says that no forecast is available. | 3 |
| AT-15 | M | Every approved event of the next 30 days is present with all fields. | 4 |
| AT-16 | S | An event that ends before it starts is rejected. A valid one is saved as pending. | 4 |
| AT-17 | S | The outdoor test event has the warning, the indoor one at the same time does not. | 4 |
| AT-18 | M | Administrator endpoints return 401 to visitors and 403 to citizens. | 2 |
| AT-19 | S | The documentation page lists every endpoint. | 4 |

AT-01 and AT-06 belong to M requirements but no prototype stage names them yet. AT-12 belongs to FR-12, which is outside the prototype.

## Non-functional tests

| Test | Pr. | Attribute | What has to be true |
|---|---|---|---|
| NT-01 | M | Accuracy | On a calibrated camera the mean error is at most 5% of lot capacity, and the status is right in at least 90% of frames. |
| NT-02 | M | Performance | Map and list endpoints answer in 300 ms (median) and 1 s (95th percentile) with 50 concurrent users. |
| NT-03 | S | Freshness | A camera frame becomes a number on the map within 60 s. |
| NT-04 | M | Usability | The mean SUS score is above 68 with at least 15 participants. |
| NT-05 | S | Layout | All pages work at a width of 360 px without horizontal scrolling. |
| NT-06 | M | Security | Passwords are hashed, input is validated, roles are checked on the server, traffic uses HTTPS. |
| NT-07 | M | Privacy | Camera frames are deleted after counting. Photo metadata are removed. Report authors are not public. Account data stay in Kazakhstan. |
| NT-08 | M | Transparency | Every number or alert made by a model or a rule is labelled as automatic, with its source and time. |
| NT-09 | M | Reliability | If the camera worker or the weather provider stops, all other functions keep working. |
| NT-10 | S | Maintainability | Every pull request runs all tests. Backend line coverage is at least 60%. |
| NT-11 | S | Languages | The interface is available in Kazakh, Russian and English. |

## Occupancy test

- Two Astana lots, filmed with the owner's consent: at least 60 frames on 3 days, with snow and evening frames.
- The first 10 frames of each camera are for calibration, the later ones for the test.
- A second person labels 20% of the frames, and we report Cohen's kappa.
- Intervals come from 1000 bootstrap samples of whole frames.

## User study

- At least 15 adults from Astana do three tasks with our map and with their usual tools, in alternating order.
- Wilcoxon signed-rank test at 0.05, and the System Usability Scale.
- No data are collected before consent and the ethics decision.

## Other tests

- Unit and database tests run on every pull request, integration tests from sprint 2, acceptance tests in week 8.
- Week 9: load test with 50 users for 10 minutes on a server with 2 vCPU and 4 GB, and a worker stopped by hand to check NFR-09.
