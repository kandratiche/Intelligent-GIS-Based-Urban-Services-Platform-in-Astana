from datetime import timedelta

import pytest
from django.contrib.gis.geos import Point
from django.test import Client
from django.utils import timezone

from accounts.models import User
from hazards.models import HazardReport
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


@pytest.fixture(autouse=True)
def quick_passwords(settings):
    """The real hashing is slow on purpose. Tests need a fast one."""
    fast = "django.contrib.auth.hashers.MD5PasswordHasher"
    settings.PASSWORD_HASHERS = [fast, *settings.PASSWORD_HASHERS]


@pytest.fixture(autouse=True)
def photo_dir(settings, tmp_path):
    settings.PHOTO_DIR = tmp_path / "photos"
    return settings.PHOTO_DIR


@pytest.fixture
def citizen(db):
    return User.objects.create_user("citizen@example.test", "a-long-password")


@pytest.fixture
def administrator(db):
    return User.objects.create_user("admin@example.test", "a-long-password", role="administrator")


@pytest.fixture
def signed_in():
    """signed_in(user) is a browser where this user has signed in."""

    def browser(user):
        client = Client()
        client.force_login(user)
        return client

    return browser


@pytest.fixture
def make_report(citizen):
    def make(status="pending", author=citizen, **fields):
        values = {"category": "ice", "text": "Ice at the bus stop"} | fields
        return HazardReport.objects.create(
            author=author, status=status, location=Point(71.43, 51.13, srid=4326), **values
        )

    return make
