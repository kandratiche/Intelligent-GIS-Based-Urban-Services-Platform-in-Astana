# ADR-003. Nothing is public before approval

> Rebuilt on 26 December 2026 from Table 5 of `PA2_Report.docx`. The original record had more text.

**Status:** accepted

**Context.** Anyone with an account can send a hazard report or an event, and people may act on what the map shows.

**Decision.** Every report and event starts as `pending`. Only an administrator makes it public (FR-08, FR-09). Visitors read from the views `public_hazard` and `public_event`, so a mistake in one API query does not open the whole table.

**Alternatives.** Publish at once and remove later. Let a model decide.

**Reason.** False or offensive reports do not reach the map.

**Cost.** A delay before a real hazard is visible, and work for the administrator.
