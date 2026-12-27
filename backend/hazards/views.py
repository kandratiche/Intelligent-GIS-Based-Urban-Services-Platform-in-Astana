from django.db import transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from accounts.models import User
from core.times import local_time
from hazards.forms import HazardFilter, ReportForm
from hazards.models import HazardReport, PublicHazard
from hazards.photos import new_photo_name, photo_path, save_photo
from moderation.models import ModerationDecision


def describe_hazard(hazard):
    """The public part of a report. There is no author in it (NFR-07)."""
    return {
        "id": hazard.id,
        "category": hazard.category,
        "severity": hazard.severity,
        "text": hazard.text,
        "lat": hazard.location.y,
        "lng": hazard.location.x,
        "has_photo": hazard.has_photo,
        "created_at": local_time(hazard.created_at),
    }


def describe_own(report, decision=None):
    """A report for its author: also the status and the last decision (FR-10)."""
    return describe_hazard(report) | {
        "status": report.status,
        "decision": decision and decision.decision,
        "reason": decision.reason if decision else "",
    }


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticatedOrReadOnly])
def hazards(request):
    return send_report(request) if request.method == "POST" else approved_hazards(request)


def approved_hazards(request):
    chosen = HazardFilter(data=request.query_params)
    chosen.is_valid(raise_exception=True)
    found = PublicHazard.objects.filter(**chosen.validated_data).order_by("-created_at")
    return Response({"hazards": [describe_hazard(hazard) for hazard in found]})


def send_report(request):
    form = ReportForm(data=request.data)
    form.is_valid(raise_exception=True)
    fields = dict(form.validated_data)
    photo = fields.pop("photo", None)
    name = new_photo_name() if photo else None
    with transaction.atomic():  # no report if the photo cannot be saved
        report = HazardReport.objects.create(author=request.user, photo=name, **fields)
        if photo:
            save_photo(name, photo)
    return Response(describe_own(report), status=201)


def last_decisions(reports):
    """{report id: its last decision}, one query for any number of reports."""
    decisions = (
        ModerationDecision.objects.filter(hazard__in=reports)
        .order_by("hazard_id", "-id")
        .distinct("hazard_id")
    )
    return {decision.hazard_id: decision for decision in decisions}


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_reports(request):
    reports = list(HazardReport.objects.filter(author=request.user).order_by("-created_at"))
    decisions = last_decisions(reports)
    return Response(
        {"reports": [describe_own(report, decisions.get(report.id)) for report in reports]}
    )


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def hazard(request, hazard_id):
    """FR-08: a report that is not approved does not exist for this address."""
    return Response(describe_hazard(get_object_or_404(PublicHazard, pk=hazard_id)))


@never_cache  # a withdrawn photo must disappear at once
@api_view(["GET"])
@permission_classes([AllowAny])
def hazard_photo(request, hazard_id):
    report = get_object_or_404(HazardReport, pk=hazard_id, photo__isnull=False)
    is_public = PublicHazard.objects.filter(pk=hazard_id).exists()
    if not is_public and not may_see_unapproved(request.user, report):
        raise Http404
    try:
        return FileResponse(photo_path(report.photo).open("rb"), content_type="image/jpeg")
    except FileNotFoundError as error:
        raise Http404 from error


def may_see_unapproved(user, report):
    return user.is_authenticated and (
        user.id == report.author_id or user.role == User.Role.ADMINISTRATOR
    )
