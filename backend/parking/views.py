from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from core.limits import FREE_FROM_PERCENT, MAX_READING_AGE
from core.times import local_time
from parking.readings import current_lots, public_lots, readings_of_today

# The client gets the limits from here, so it has no copy of its own.
OUTDATED_AFTER_MINUTES = int(MAX_READING_AGE.total_seconds() // 60)


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def lots(request):
    return Response(
        {"outdated_after_minutes": OUTDATED_AFTER_MINUTES, "lots": current_lots(timezone.now())}
    )


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def lot_history(request, lot_id):
    lot = get_object_or_404(public_lots(), pk=lot_id)
    midnight, readings = readings_of_today(lot, timezone.now())
    return Response(
        {
            "day_start": local_time(midnight),
            "free_from_percent": FREE_FROM_PERCENT,
            "outdated_after_minutes": OUTDATED_AFTER_MINUTES,
            "readings": readings,
        }
    )
