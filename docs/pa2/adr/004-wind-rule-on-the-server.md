# ADR-004. Wind rule on the server

> Rebuilt on 26 December 2026 from Table 5 of `PA2_Report.docx`. The original record had more text.

**Status:** accepted

**Context.** Residents need a warning before strong wind, and an outdoor event at that time needs a mark (FR-13, FR-17).

**Decision.** A worker asks Open-Meteo for gusts every 30 minutes, compares them with the threshold (15 m/s by default) and stores the alert.

**Alternatives.** Calls from the client. A trained model.

**Reason.** 48 calls a day, while the free limit is 10,000. The alert is stored, so FR-17 can use it. A fixed rule is easy to check: 14.9 m/s gives no alert, 15.0 gives one.

**Cost.** An alert can be 30 minutes late.
