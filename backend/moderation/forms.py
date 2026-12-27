from rest_framework import serializers

from core.limits import MAX_REASON_TEXT
from hazards.models import HazardReport
from moderation.models import ModerationDecision


class DecisionForm(serializers.Serializer):
    """Stage 4 adds `event` next to `hazard`."""

    hazard = serializers.PrimaryKeyRelatedField(queryset=HazardReport.objects.all())
    decision = serializers.ChoiceField(ModerationDecision.Decision.choices)
    reason = serializers.CharField(max_length=MAX_REASON_TEXT, allow_blank=True, default="")
    severity = serializers.ChoiceField(HazardReport.Severity.choices, required=False)
