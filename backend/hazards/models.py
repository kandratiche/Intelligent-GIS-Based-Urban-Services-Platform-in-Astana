from django.db import models
from django.db.models import Q

from core.models import Submission


class HazardReport(Submission):
    class Category(models.TextChoices):
        FLOOD = "flood"
        ICE = "ice"
        AIR_QUALITY = "air_quality"
        CONSTRUCTION = "construction"
        ROAD_DAMAGE = "road_damage"

    class Severity(models.TextChoices):
        LOW = "low"
        MEDIUM = "medium"
        HIGH = "high"

    category = models.CharField(max_length=20, choices=Category)
    severity = models.CharField(max_length=10, choices=Severity, db_default=Severity.MEDIUM)
    text = models.TextField()
    photo = models.CharField(max_length=200, null=True, blank=True)

    class Meta(Submission.Meta):
        db_table = "hazard_report"
        constraints = [
            *Submission.Meta.constraints,
            models.CheckConstraint(
                condition=Q(
                    category__in=["flood", "ice", "air_quality", "construction", "road_damage"]
                ),
                name="hazard_category_known",
            ),
            models.CheckConstraint(
                condition=Q(severity__in=["low", "medium", "high"]), name="hazard_severity_known"
            ),
            # FR-07: at least one character that is not a space.
            models.CheckConstraint(condition=Q(text__regex=r"\S"), name="hazard_text_not_empty"),
        ]
