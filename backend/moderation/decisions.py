"""The rules of moderation (FR-09). Figure 7 of PA2 shows the same states."""

from django.db import transaction
from rest_framework.exceptions import APIException

from hazards.models import HazardReport
from moderation.models import ModerationDecision

Decision = ModerationDecision.Decision
Status = HazardReport.Status

# decision: (status it needs, status it gives)
STEPS = {
    Decision.APPROVE: (Status.PENDING, Status.APPROVED),
    Decision.REJECT: (Status.PENDING, Status.REJECTED),
    Decision.WITHDRAW: (Status.APPROVED, Status.REJECTED),
}


class AlreadyDecided(APIException):
    status_code = 409
    default_detail = "Another decision came first. The list is up to date now."


@transaction.atomic
def decide_hazard(report_id, decision, moderator, reason="", severity=None):
    """Change the status and keep the decision, both or none."""
    # The lock makes a second administrator wait and then see the new status.
    report = HazardReport.objects.select_for_update().get(pk=report_id)
    needed, given = STEPS[decision]
    if report.status != needed:
        raise AlreadyDecided
    report.status = given
    if severity and decision == Decision.APPROVE:
        report.severity = severity
    report.save(update_fields=["status", "severity"])
    return ModerationDecision.objects.create(
        hazard=report, decision=decision, reason=reason, moderator=moderator
    )
