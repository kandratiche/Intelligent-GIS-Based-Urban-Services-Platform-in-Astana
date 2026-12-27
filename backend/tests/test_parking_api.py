from datetime import datetime, timedelta

import pytest
from django.utils import timezone

from parking.models import OccupancyObservation

pytestmark = pytest.mark.django_db


def get_lot(client):
    (lot,) = client.get("/api/parking/lots").json()["lots"]
    return lot


@pytest.mark.parametrize(
    "free, status", [(30, "free"), (29, "filling"), (10, "filling"), (9, "full")]
)
def test_at_02_status_follows_the_share_of_free_places(client, make_lot, free, status):
    make_lot(capacity=100, readings={1: free})
    lot = get_lot(client)
    assert (lot["free"], lot["capacity"], lot["status"]) == (free, 100, status)


def test_at_02_a_lot_has_its_source_time_and_place(client, make_lot):
    make_lot(readings={3: 42})
    lot = get_lot(client)
    assert lot["source"] == "demo"
    assert lot["observed_at"].endswith("+05:00")  # the time in Astana
    assert lot["age_minutes"] == 3
    assert (lot["lat"], lot["lng"]) == (51.13, 71.43)


def test_the_last_reading_wins(client, make_lot):
    make_lot(readings={9: 80, 1: 12, 5: 50})
    assert get_lot(client)["free"] == 12


def test_at_04_a_reading_of_10_minutes_is_shown(client, make_lot, monkeypatch):
    lot = make_lot()
    now = timezone.now()
    OccupancyObservation.objects.create(
        lot=lot, free=42, source="demo", observed_at=now - timedelta(minutes=10)
    )
    monkeypatch.setattr("parking.views.timezone.now", lambda: now)
    assert get_lot(client)["free"] == 42


def test_at_04_a_reading_of_14_minutes_is_outdated_and_gives_no_number(client, make_lot):
    make_lot(readings={14: 42})
    lot = get_lot(client)
    assert lot["status"] == "outdated"
    assert lot["free"] is None
    assert lot["age_minutes"] == 14
    assert "42" not in str(lot["free"])


def test_a_lot_without_readings_is_outdated(client, make_lot):
    make_lot()
    lot = get_lot(client)
    assert (lot["status"], lot["free"], lot["observed_at"]) == ("outdated", None, None)


def test_a_lot_without_an_active_camera_is_not_public(client, make_lot):
    hidden = make_lot(active=False, readings={1: 10})
    assert client.get("/api/parking/lots").json()["lots"] == []
    assert client.get(f"/api/parking/lots/{hidden.id}/history").status_code == 404


def test_at_05_history_equals_the_stored_readings_of_today(client, make_lot, monkeypatch):
    lot = make_lot()
    noon = timezone.localtime().replace(hour=12, minute=0, second=0, microsecond=0)
    times = {
        noon - timedelta(hours=13): 1,  # yesterday, 23:00
        noon - timedelta(hours=12): 2,  # today, 00:00
        noon - timedelta(minutes=5): 3,
        noon: 4,
    }
    for observed_at, free in times.items():
        OccupancyObservation.objects.create(
            lot=lot, free=free, source="demo", observed_at=observed_at
        )
    monkeypatch.setattr("parking.views.timezone.now", lambda: noon)
    history = client.get(f"/api/parking/lots/{lot.id}/history").json()
    assert [reading["free"] for reading in history["readings"]] == [2, 3, 4]
    assert datetime.fromisoformat(history["readings"][-1]["observed_at"]) == noon
    assert history["day_start"][11:19] == "00:00:00"
    assert history["free_from_percent"] == 30


def test_the_list_needs_two_queries_for_any_number_of_lots(
    client, make_lot, django_assert_num_queries
):
    for number in range(5):
        make_lot(name=f"Lot {number}", readings={1: 10, 6: 20})
    with django_assert_num_queries(2):
        client.get("/api/parking/lots")


def test_the_api_is_read_only(client, make_lot):
    make_lot()
    assert client.post("/api/parking/lots", {}).status_code in (403, 405)
