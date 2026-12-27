from django.contrib.gis.db import models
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

    @property
    def has_photo(self):
        return self.photo is not None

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


class PublicHazard(models.Model):
    """The view with approved reports only. Everything that visitors see is read from here."""

    category = models.CharField(max_length=20)
    severity = models.CharField(max_length=10)
    text = models.TextField()
    location = models.PointField(srid=4326)
    has_photo = models.BooleanField()
    created_at = models.DateTimeField()

    class Meta:
        db_table = "public_hazard"
        managed = False  # migration 0002 creates the view
