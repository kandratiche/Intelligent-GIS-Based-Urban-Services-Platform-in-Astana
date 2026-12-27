from io import StringIO
from pathlib import Path

import pytest
from django.contrib.auth import get_user_model
from django.contrib.gis.geos import Point
from django.core.management import call_command
from django.db import connection

from core.limits import DEFAULT_WIND_THRESHOLD_MS
from hazards.models import HazardReport
from weather.models import WeatherSetting

SMOKE_TEST = Path(__file__).resolve().parents[2] / "database" / "smoke_test.sql"


@pytest.mark.django_db
def test_smoke_test_passes_after_migrations():
    # The test already runs in a transaction that is rolled back, so we skip the script's own one.
    script = SMOKE_TEST.read_text(encoding="utf-8")
    script = script.replace("\nBEGIN;\n", "\n", 1).replace("\nROLLBACK;\n", "\n")
    with connection.cursor() as cursor:
        cursor.execute(script)


@pytest.mark.django_db
def test_models_and_migrations_agree():
    call_command("makemigrations", "--check", "--dry-run", stdout=StringIO())


@pytest.mark.django_db
def test_wind_threshold_starts_with_the_default():
    assert WeatherSetting.objects.get().wind_threshold_ms == DEFAULT_WIND_THRESHOLD_MS == 15


@pytest.mark.django_db
def test_password_is_stored_as_a_hash():
    user = get_user_model().objects.create_user("Citizen@Example.test", "a long password")
    user.refresh_from_db()
    assert user.email == "citizen@example.test"
    assert user.role == "citizen"
    assert "a long password" not in user.password
    assert user.check_password("a long password")


@pytest.mark.django_db
def test_point_keeps_its_place():
    author = get_user_model().objects.create_user("a@example.test", "a long password")
    report = HazardReport.objects.create(
        author=author, category="ice", text="Ice", location=Point(71.43, 51.13)
    )
    report.refresh_from_db()
    assert (report.location.x, report.location.y) == (71.43, 51.13)
    assert report.status == "pending"
