"""Checks what people send to the hazard addresses."""

from rest_framework import serializers

from core.fields import MapPoint
from core.limits import MAX_REPORT_TEXT
from hazards.models import HazardReport
from hazards.photos import clean_photo


def same_message(text, *kinds):
    return dict.fromkeys(kinds, text)


class ReportForm(serializers.Serializer):
    """FR-07. The severity is not here: the administrator sets it with the approval."""

    category = serializers.ChoiceField(
        HazardReport.Category.choices,
        error_messages=same_message("Choose a category.", "required", "null", "invalid_choice"),
    )
    location = MapPoint()
    text = serializers.CharField(
        max_length=MAX_REPORT_TEXT,
        error_messages=same_message("Write what happened.", "required", "null", "blank"),
    )
    photo = serializers.FileField(required=False)

    def validate_photo(self, upload):
        return clean_photo(upload)


class HazardFilter(serializers.Serializer):
    """FR-11"""

    category = serializers.ChoiceField(HazardReport.Category.choices, required=False)
    severity = serializers.ChoiceField(HazardReport.Severity.choices, required=False)
