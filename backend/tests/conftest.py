from datetime import timedelta

import pytest
from django.contrib.gis.geos import Point
from django.utils import timezone

from parking.models import Camera, OccupancyObservation, ParkingLot


@pytest.fixture
def make_lot(db):
    """Create a lot with an active camera and readings given as {minutes ago: free places}."""

    def make(name="Test lot", capacity=100, readings=None, active=True, **camera):
        lot = ParkingLot.objects.create(
            name=name, capacity=capacity, location=Point(71.43, 51.13, srid=4326)
        )
        fields = {"slot_map": [], "model_version": "test", "calibrated_at": timezone.now()}
        Camera.objects.create(lot=lot, active=active, **(fields | camera))
        for minutes, free in (readings or {}).items():
            OccupancyObservation.objects.create(
                lot=lot,
                free=free,
                source="demo",
                observed_at=timezone.now() - timedelta(minutes=minutes),
            )
        return lot

    return make
