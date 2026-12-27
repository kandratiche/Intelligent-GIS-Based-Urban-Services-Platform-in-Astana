from django.conf import settings
from django.contrib.gis.db import models
from django.db.models.functions import Now


class Submission(models.Model):
    """What hazard reports and events share: an author, a point and a moderation status."""

    class Status(models.TextChoices):
        PENDING = "pending"
        APPROVED = "approved"
        REJECTED = "rejected"

    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    location = models.PointField(srid=4326)
    status = models.CharField(max_length=10, choices=Status, db_default=Status.PENDING)
    created_at = models.DateTimeField(db_default=Now())

    class Meta:
        abstract = True
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=["pending", "approved", "rejected"]),
                name="%(class)s_status_known",
            ),
        ]
