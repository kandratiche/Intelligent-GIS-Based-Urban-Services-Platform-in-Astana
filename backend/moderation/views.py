from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.permissions import IsAdministrator
from core.times import local_time
from hazards.models import HazardReport
from hazards.views import describe_hazard
from moderation.decisions import Decision, decide_hazard
from moderation.forms import DecisionForm
from moderation.models import ModerationDecision

LATEST = 50


def describe_decision(decision):
    report = decision.hazard
    approved = report.status == HazardReport.Status.APPROVED
    return {
        "id": decision.id,
        "hazard": report.id,
        "category": report.category,
        "text": report.text,
        "decision": decision.decision,
        "reason": decision.reason,
        "decided_at": local_time(decision.decided_at),
        "can_withdraw": approved and decision.decision == Decision.APPROVE,
    }


@never_cache
@api_view(["GET"])
@permission_classes([IsAdministrator])
def queue(request):
    """Records that wait for a decision, the oldest first. Events join in stage 4."""
    reports = HazardReport.objects.filter(status=HazardReport.Status.PENDING).order_by("id")
    return Response({"items": [{"kind": "hazard"} | describe_hazard(r) for r in reports]})


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAdministrator])
def decisions(request):
    if request.method == "POST":
        return make_decision(request)
    latest = (
        ModerationDecision.objects.filter(hazard__isnull=False)
        .select_related("hazard")
        .order_by("-id")[:LATEST]
    )
    return Response({"decisions": [describe_decision(decision) for decision in latest]})


def make_decision(request):
    form = DecisionForm(data=request.data)
    form.is_valid(raise_exception=True)
    fields = dict(form.validated_data)
    report = fields.pop("hazard")
    decision = decide_hazard(report.id, moderator=request.user, **fields)
    return Response(describe_decision(decision), status=201)
