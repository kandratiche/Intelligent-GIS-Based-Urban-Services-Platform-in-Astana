from django.conf import settings
from django.db import models
from django.db.models import Q
from django.db.models.functions import Now


class ModerationDecision(models.Model):
    """FR-09: every decision is kept, also after a later one changes the status."""

    class Decision(models.TextChoices):
        APPROVE = "approve"
        REJECT = "reject"
        WITHDRAW = "withdraw"  # takes an approved record off the map

    hazard = models.ForeignKey(
        "hazards.HazardReport", on_delete=models.PROTECT, null=True, blank=True
    )
    event = models.ForeignKey("events.CityEvent", on_delete=models.PROTECT, null=True, blank=True)
    decision = models.CharField(max_length=10, choices=Decision)
    reason = models.TextField(blank=True, db_default="")
    moderator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    decided_at = models.DateTimeField(db_default=Now())

    class Meta:
        db_table = "moderation_decision"
        constraints = [
            models.CheckConstraint(
                condition=Q(decision__in=["approve", "reject", "withdraw"]), name="decision_known"
            ),
            models.CheckConstraint(
                condition=Q(hazard__isnull=False, event__isnull=True)
                | Q(hazard__isnull=True, event__isnull=False),
                name="decision_has_one_subject",
            ),
        ]
