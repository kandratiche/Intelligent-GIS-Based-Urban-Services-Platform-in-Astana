# ADR-001. Django REST Framework for the API

> Rebuilt on 26 December 2026 from Table 5 of `PA2_Report.docx`. The original record had more text.

**Status:** accepted

**Context.** Three students build accounts, two roles, moderation and queries by place in a few weeks. The supervisor asked to choose the backend by requirements, development time, integration needs and skills.

**Decision.** Django with Django REST Framework.

**Alternatives.** FastAPI, NestJS. Scores in the October comparison: Django REST Framework 74, FastAPI 71, NestJS 46.

**Reason.** Accounts, roles, admin pages and PostGIS support are included (FR-09, FR-18).

**Cost.** The framework is heavier. API documentation needs an extra package (`drf-spectacular`, FR-19).
