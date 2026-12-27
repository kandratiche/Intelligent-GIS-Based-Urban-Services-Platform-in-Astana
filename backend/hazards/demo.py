"""Example reports for the demonstration. The word "Example" says that they are not real."""

from django.contrib.gis.geos import Point

from hazards.models import HazardReport
from moderation.decisions import decide_hazard

EXAMPLES = [
    # category, severity, latitude, longitude, text
    ("ice", "high", 51.1548, 71.4300, "Example. Black ice on the bridge, drive slowly."),
    ("flood", "medium", 51.1610, 71.4080, "Example. High water, the lower path on the embankment is closed."),
    ("air_quality", "medium", 51.1190, 71.3720, "Example. Smoke and poor air near the industrial zone."),
    ("construction", "low", 51.1165, 71.4010, "Example. One lane is closed for road works."),
]


def seed_reports(citizen, administrator):
    """Four approved examples. One that was withdrawn during a demonstration comes back."""
    for category, severity, lat, lng, text in EXAMPLES:
        approved = HazardReport.objects.filter(author=citizen, text=text, status="approved")
        if approved.exists():
            continue
        report = HazardReport.objects.create(
            author=citizen, category=category, text=text, location=Point(lng, lat, srid=4326)
        )
        decide_hazard(report.id, "approve", administrator, severity=severity)
