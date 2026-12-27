from django.db import models
from django.db.models import F, Q

from core.models import Submission


class CityEvent(Submission):
    name = models.CharField(max_length=200)
    place = models.CharField(max_length=200)
    outdoor = models.BooleanField()
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()

    class Meta(Submission.Meta):
        db_table = "city_event"
        indexes = [models.Index(fields=["starts_at", "ends_at"], name="city_event_time")]
        constraints = [
            *Submission.Meta.constraints,
            models.CheckConstraint(condition=Q(name__regex=r"\S"), name="event_name_not_empty"),
            # FR-16
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="event_ends_after_start"
            ),
        ]
