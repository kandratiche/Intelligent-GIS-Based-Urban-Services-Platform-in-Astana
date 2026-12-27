"""What the API says about the lots. The rules come from occupancy.lot."""

from datetime import timedelta

from django.utils import timezone
from occupancy.lot import is_outdated, lot_status

from parking.models import OccupancyObservation, ParkingLot


def public_lots():
    """A lot is public when it has an active camera, so a calibrated one (FR-06)."""
    return ParkingLot.objects.filter(cameras__active=True).distinct().order_by("name")


def local_time(moment):
    return timezone.localtime(moment).isoformat(timespec="seconds")


def describe_lot(lot, last, now):
    """One lot with its last reading. An outdated number is not given at all (FR-04)."""
    outdated = last is None or is_outdated(last.observed_at, now)
    return {
        "id": lot.id,
        "name": lot.name,
        "lat": lot.location.y,
        "lng": lot.location.x,
        "capacity": lot.capacity,
        "free": None if outdated else last.free,
        "status": "outdated" if outdated else lot_status(last.free, lot.capacity),
        "source": last.source if last else None,
        "observed_at": local_time(last.observed_at) if last else None,
        "age_minutes": int((now - last.observed_at) / timedelta(minutes=1)) if last else None,
    }


def current_lots(now):
    lots = list(public_lots())
    last_readings = (
        OccupancyObservation.objects.filter(lot__in=lots)
        .order_by("lot_id", "-observed_at")
        .distinct("lot_id")
    )
    last = {reading.lot_id: reading for reading in last_readings}
    return [describe_lot(lot, last.get(lot.id), now) for lot in lots]


def readings_of_today(lot, now):
    """Every stored reading since midnight in Astana (FR-05)."""
    midnight = timezone.localtime(now).replace(hour=0, minute=0, second=0, microsecond=0)
    readings = lot.observations.filter(
        observed_at__gte=midnight, observed_at__lt=midnight + timedelta(days=1)
    ).order_by("observed_at")
    return midnight, [
        {"observed_at": local_time(reading.observed_at), "free": reading.free}
        for reading in readings
    ]
