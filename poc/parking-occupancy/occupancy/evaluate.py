"""Measure the model and the baseline on a camera they have not seen.

    python -m occupancy.evaluate

Train on one camera, test on the other, in both directions. Calibration frames
come from the first half of the day, test frames from the second half.
The results go to results/results.json and results/results.md.

NFR-01 asks for a mean error of at most 5% of the capacity and the right lot
status in at least 90% of frames.
"""

import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from occupancy.dataset import frame_numbers, load_images, split_day
from occupancy.features import HAZE_LEVELS, camera_features
from occupancy.lot import lot_status
from occupancy.model import (
    balanced_accuracy,
    busy_probabilities,
    image_weights,
    train_edge_rule,
    train_model,
)

RESULTS_DIR = Path(__file__).resolve().parent.parent / "results"
DIRECTIONS = (("A", "B"), ("B", "A"))
CALIBRATION_SIZES = (0, 3, 10)
RANDOM_DRAWS = 50
BOOTSTRAP_SAMPLES = 1000
SEED = 2026


def load_camera(name):
    """Everything about one camera as arrays. `frame` numbers the frames by time."""
    images = load_images(name)
    numbers = np.array(frame_numbers(images))
    return {
        "busy": np.array([image.busy for image in images]),
        "frame": numbers,
        "frame_count": int(numbers.max()) + 1,
        "capacity": int((numbers == 0).sum()),
        **camera_features(name),
    }


def spread_frames(frames, count):
    """Frames at equal distances, from the first to the last."""
    if count == 0:
        return np.array([], dtype=int)
    return np.array(frames)[np.linspace(0, len(frames) - 1, count).round().astype(int)]


def frame_scores(busy, predicted, frame):
    """For every frame: error in free places and whether the lot status is right."""
    errors, right = [], []
    for number in np.unique(frame):
        rows = frame == number
        capacity = int(rows.sum())
        free, counted = int((~busy[rows]).sum()), int((~predicted[rows]).sum())
        errors.append(abs(free - counted))
        right.append(lot_status(free, capacity) == lot_status(counted, capacity))
    return np.array(errors), np.array(right)


def interval(values, rng):
    """95% interval of the mean from bootstrap samples of whole frames."""
    picks = rng.integers(0, len(values), size=(BOOTSTRAP_SAMPLES, len(values)))
    low, high = np.quantile(values[picks].mean(axis=1), [0.025, 0.975])
    return [round(float(low), 3), round(float(high), 3)]


def measure(busy, predicted, frame, rng):
    errors, right = frame_scores(busy, predicted, frame)
    return {
        "balanced_accuracy": round(balanced_accuracy(busy, predicted), 3),
        "mean_error": round(float(errors.mean()), 2),
        "mean_error_interval": interval(errors, rng),
        "right_status": round(float(right.mean()), 3),
        "right_status_interval": interval(right, rng),
    }


def meets_nfr_01(scores, capacity):
    return bool(scores["mean_error"] <= 0.05 * capacity and scores["right_status"] >= 0.9)


def run_condition(known, new, calibration_frames, test_frames, rng):
    """Train both methods with the given calibration frames and test them."""
    local = np.isin(new["frame"], calibration_frames)
    test = np.isin(new["frame"], test_frames)
    busy = np.concatenate([known["busy"], new["busy"][local]])
    weights = image_weights(known["busy"], new["busy"][local])

    limit = train_edge_rule(
        np.concatenate([known["edges"], new["edges"][local]]), busy, weights
    )
    model = train_model(
        np.concatenate([known["features"], new["features"][local]]), busy, weights
    )
    truth, frame = new["busy"][test], new["frame"][test]
    predictions = {
        "edge_rule": new["edges"][test] >= limit,
        "model": busy_probabilities(model, new["features"][test]) >= 0.5,
    }
    for level in HAZE_LEVELS:
        name = f"haze_{level}"
        predictions[name] = busy_probabilities(model, new[name]) >= 0.5
    scores = {name: measure(truth, p, frame, rng) for name, p in predictions.items()}
    for score in scores.values():
        score["meets_nfr_01"] = meets_nfr_01(score, new["capacity"])
    return scores


def evaluate_direction(known_name, new_name):
    rng = np.random.default_rng(SEED)
    known, new = load_camera(known_name), load_camera(new_name)
    morning, afternoon = split_day(new["frame_count"])
    result = {
        "known_camera": known_name,
        "new_camera": new_name,
        "capacity": new["capacity"],
        "test_frames": len(afternoon),
        "conditions": {},
    }
    for count in CALIBRATION_SIZES:
        chosen = spread_frames(morning, count)
        scores = run_condition(known, new, chosen, afternoon, rng)
        if count:
            # The same number of frames, picked at random: does the choice matter?
            draws = [
                run_condition(
                    known, new, rng.choice(morning, count, replace=False), afternoon, rng
                )["model"]
                for _ in range(RANDOM_DRAWS)
            ]
            scores["model_random_frames"] = {
                key: [min(d[key] for d in draws), max(d[key] for d in draws)]
                for key in ("balanced_accuracy", "mean_error", "right_status")
            }
            scores["model_random_frames"]["meet_nfr_01"] = sum(d["meets_nfr_01"] for d in draws)
        result["conditions"][str(count)] = scores
    return result


def span(low_high, style):
    return f"{low_high[0]:{style}}-{low_high[1]:{style}}"


def to_markdown(results):
    """Tables for the report. Written by the code, so they cannot drift from the data."""
    main, random_picks, haze = [], [], []
    for result in results:
        direction = f"{result['known_camera']} to {result['new_camera']}"
        capacity = result["capacity"]
        for count, scores in result["conditions"].items():
            for key, label in (("edge_rule", "Edge rule"), ("model", "Model")):
                s = scores[key]
                main.append(
                    f"| {direction} | {count} | {label} | {s['balanced_accuracy']:.2f} "
                    f"| {s['mean_error']:.1f} of {capacity} ({span(s['mean_error_interval'], '.1f')}) "
                    f"| {s['right_status']:.0%} ({span(s['right_status_interval'], '.0%')}) "
                    f"| {'yes' if s['meets_nfr_01'] else 'no'} |"
                )
            for level in HAZE_LEVELS:
                s = scores[f"haze_{level}"]
                haze.append(
                    f"| {direction} | {count} | {level} | {s['balanced_accuracy']:.2f} "
                    f"| {s['mean_error']:.1f} of {capacity} | {s['right_status']:.0%} |"
                )
            if "model_random_frames" in scores:
                r = scores["model_random_frames"]
                random_picks.append(
                    f"| {direction} | {count} | {span(r['balanced_accuracy'], '.2f')} "
                    f"| {span(r['mean_error'], '.1f')} | {span(r['right_status'], '.0%')} "
                    f"| {r['meet_nfr_01']} of {RANDOM_DRAWS} |"
                )
    return "\n".join(
        [
            "# PoC results",
            "",
            "Generated by `python -m occupancy.evaluate`. Do not edit by hand.",
            "",
            "## Clean images, calibration frames spread over the morning",
            "",
            "| Direction | Calibration frames | Method | Balanced accuracy "
            "| Mean error, places (95% interval) | Right status (95% interval) | NFR-01 |",
            "|---|---|---|---|---|---|---|",
            *main,
            "",
            f"## Model, {RANDOM_DRAWS} random picks of calibration frames, lowest to highest",
            "",
            "| Direction | Calibration frames | Balanced accuracy | Mean error, places "
            "| Right status | Picks that meet NFR-01 |",
            "|---|---|---|---|---|---|",
            *random_picks,
            "",
            "## Model, simulated haze",
            "",
            "| Direction | Calibration frames | Haze level | Balanced accuracy "
            "| Mean error, places | Right status |",
            "|---|---|---|---|---|---|",
            *haze,
            "",
        ]
    )


if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=2) as pool:  # both directions at once
        all_results = list(pool.map(evaluate_direction, *zip(*DIRECTIONS)))
    RESULTS_DIR.mkdir(exist_ok=True)
    (RESULTS_DIR / "results.json").write_text(
        json.dumps(all_results, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    table = to_markdown(all_results)
    (RESULTS_DIR / "results.md").write_text(table, encoding="utf-8", newline="\n")
    print(table)
