import numpy as np
import pytest

from occupancy.model import (
    balanced_accuracy,
    busy_probabilities,
    image_weights,
    load_model,
    save_model,
    train_edge_rule,
    train_model,
)


def test_balanced_accuracy_does_not_reward_always_busy():
    assert balanced_accuracy([1] * 9 + [0], [1] * 10) == 0.5
    assert balanced_accuracy([1, 1, 0], [1, 0, 0]) == 0.75


def test_few_local_images_weigh_as_much_as_many_known_ones():
    weights = image_weights(np.array([True] * 90 + [False] * 10), np.array([True, False]))
    assert weights[:100].sum() == pytest.approx(weights[100:].sum())
    assert weights[:90].sum() == pytest.approx(weights[90:100].sum())


def test_weights_work_without_calibration_and_with_one_class_only():
    assert len(image_weights(np.array([True, False]), np.array([], dtype=bool))) == 2
    weights = image_weights(np.array([True, False]), np.array([True, True]))
    assert weights[:2].sum() == pytest.approx(weights[2:].sum())


def test_edge_rule_finds_the_limit_between_the_groups():
    edges = np.array([0.1, 0.12, 0.3, 0.35])
    limit = train_edge_rule(edges, [False, False, True, True], np.ones(4))
    assert 0.12 < limit <= 0.3


def test_model_separates_two_groups():
    rng = np.random.default_rng(1)
    features = np.concatenate([rng.normal(-2, 1, (50, 5)), rng.normal(2, 1, (50, 5))])
    busy = np.array([False] * 50 + [True] * 50)
    model = train_model(features, busy, np.ones(100))
    assert balanced_accuracy(busy, busy_probabilities(model, features) >= 0.5) > 0.95


def test_saved_model_gives_the_same_answers(tmp_path):
    rng = np.random.default_rng(1)
    features = rng.normal(0, 1, (60, 5))
    busy = features[:, 0] > 0
    model = train_model(features, busy, np.ones(60))
    save_model(model, tmp_path / "model.npz")
    loaded = load_model(tmp_path / "model.npz")
    assert np.allclose(busy_probabilities(loaded, features), busy_probabilities(model, features))
