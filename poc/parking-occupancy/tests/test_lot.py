import json
from datetime import datetime, timedelta

import numpy as np
import pytest

from occupancy.lot import is_outdated, lot_status, make_reading

NOW = datetime(2027, 1, 15, 12, 5)


@pytest.mark.parametrize(
    "free, status",
    [(100, "free"), (30, "free"), (29, "filling"), (10, "filling"), (9, "full"), (0, "full")],
)
def test_status_limits(free, status):
    assert lot_status(free, capacity=100) == status


def test_status_is_exact_when_the_share_is_not_a_round_number():
    # 30% of 51 is 15.3, so 16 places are free and 15 are not.
    assert lot_status(16, 51) == "free"
    assert lot_status(15, 51) == "filling"


@pytest.mark.parametrize("free, capacity", [(-1, 50), (51, 50), (0, 0)])
def test_impossible_counts_are_rejected(free, capacity):
    with pytest.raises(ValueError):
        lot_status(free, capacity)


@pytest.mark.parametrize("minutes, outdated", [(0, False), (10, False), (14, True)])
def test_age_of_a_reading(minutes, outdated):
    assert is_outdated(NOW - timedelta(minutes=minutes), NOW) is outdated


def test_reading_is_outdated_one_second_after_the_limit():
    assert is_outdated(NOW - timedelta(minutes=10, seconds=1), NOW)


def test_reading_has_the_fields_of_fr_03():
    reading = make_reading([0.9, 0.2, 0.4], NOW)
    assert reading == {
        "free": 2,
        "capacity": 3,
        "confidence": 0.767,
        "observed_at": "2027-01-15T12:05:00",
    }


def test_reading_from_model_output_can_be_written_as_json():
    reading = make_reading(np.array([0.9, 0.2], dtype=np.float64), NOW)
    assert json.loads(json.dumps(reading))["free"] == 1


def test_an_empty_frame_is_an_error_not_a_full_lot():
    with pytest.raises(ValueError):
        make_reading([], NOW)
