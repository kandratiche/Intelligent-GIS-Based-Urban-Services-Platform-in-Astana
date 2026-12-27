import pytest
from django.core.management import call_command
from django.utils import timezone

from accounts.models import User
from moderation.decisions import decide_hazard
from parking.models import Camera, OccupancyObservation, ParkingLot

pytestmark = pytest.mark.django_db


def seed():
    call_command("seed_demo", verbosity=0)


def test_seed_shows_two_fresh_lots_and_one_outdated(client):
    seed()
    lots = {lot["name"]: lot for lot in client.get("/api/parking/lots").json()["lots"]}
    assert lots["Khan Shatyr lot"]["capacity"] == 51
    assert lots["Esil Boulevard lot"]["capacity"] == 53
    assert lots["Khan Shatyr lot"]["status"] == "free"
    assert lots["Esil Boulevard lot"]["status"] == "filling"
    assert lots["Station Square lot"]["status"] == "outdated"
    assert lots["Station Square lot"]["age_minutes"] == 14
    assert {lot["source"] for lot in lots.values()} == {"demo"}


def test_seed_can_run_again():
    seed()
    before = (ParkingLot.objects.count(), Camera.objects.count(), OccupancyObservation.objects.count())
    seed()
    after = (ParkingLot.objects.count(), Camera.objects.count(), OccupancyObservation.objects.count())
    assert before == after == (3, 3, 288)


def test_seed_keeps_the_readings_of_a_real_camera():
    seed()
    lot = ParkingLot.objects.get(name="Khan Shatyr lot")
    OccupancyObservation.objects.create(
        lot=lot, free=1, source="camera", observed_at=timezone.now()
    )
    seed()
    assert lot.observations.filter(source="camera").count() == 1


def test_demo_accounts_exist_only_with_a_password(settings):
    settings.DEMO_PASSWORD = ""
    call_command("seed_demo")
    assert not User.objects.exists()


def test_demo_accounts_and_examples_come_once_and_return_after_a_withdrawal(client, settings):
    settings.DEMO_PASSWORD = "three-red-trams"
    call_command("seed_demo")
    call_command("seed_demo")
    hazards = client.get("/api/hazards").json()["hazards"]
    assert len(hazards) == 4
    assert all(hazard["text"].startswith("Example.") for hazard in hazards)

    administrator = User.objects.get(role="administrator")
    assert administrator.check_password("three-red-trams")
    decide_hazard(hazards[0]["id"], "withdraw", administrator)
    call_command("seed_demo")
    assert len(client.get("/api/hazards").json()["hazards"]) == 4
