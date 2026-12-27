import numpy as np

from occupancy.dataset import split_day
from occupancy.evaluate import frame_scores, interval, meets_nfr_01, spread_frames


def test_calibration_and_test_frames_never_overlap():
    morning, afternoon = split_day(121)
    assert len(morning) == 60 and len(afternoon) == 61
    assert max(morning) < min(afternoon)


def test_spread_frames_cover_the_whole_morning():
    morning, _ = split_day(121)
    assert spread_frames(morning, 3).tolist() == [0, 30, 59]
    assert len(spread_frames(morning, 0)) == 0
    assert len(set(spread_frames(morning, 10))) == 10


def test_frame_scores_compare_counts_not_single_slots():
    # Two mistakes that cancel out: the count is right, the slots are not.
    busy = np.array([True, False, False, False])
    predicted = np.array([False, True, False, True])
    errors, right = frame_scores(busy, predicted, np.array([0, 0, 1, 1]))
    assert errors.tolist() == [0, 1]
    assert right.tolist() == [True, True]


def test_nfr_01_needs_both_a_small_error_and_the_right_status():
    good = {"mean_error": 2.5, "right_status": 0.9}
    assert meets_nfr_01(good, capacity=50)
    assert not meets_nfr_01({**good, "mean_error": 2.6}, capacity=50)
    assert not meets_nfr_01({**good, "right_status": 0.89}, capacity=50)


def test_interval_contains_the_mean():
    values = np.arange(20)
    low, high = interval(values, np.random.default_rng(0))
    assert low < values.mean() < high
