"""Count the free places in one CNRPark frame and print the JSON record (FR-03).

    python -m occupancy.count A 17:05

The model learns from the other camera and from 3 labelled morning frames.
"""

import json
import sys
from datetime import datetime

import numpy as np

from occupancy.dataset import group_into_frames, load_images, split_day
from occupancy.evaluate import load_camera, spread_frames
from occupancy.lot import lot_status, make_reading
from occupancy.model import busy_probabilities, image_weights, train_model

CALIBRATION_FRAMES = 3


def train_for_camera(name):
    """A model for one camera: the other camera plus 3 labelled frames of this one."""
    known, new = load_camera("B" if name == "A" else "A"), load_camera(name)
    morning, _ = split_day(new["frame_count"])
    local = np.isin(new["frame"], spread_frames(morning, CALIBRATION_FRAMES))
    return train_model(
        np.concatenate([known["features"], new["features"][local]]),
        np.concatenate([known["busy"], new["busy"][local]]),
        image_weights(known["busy"], new["busy"][local]),
    )


def main(name, clock):
    images = load_images(name)
    frames = group_into_frames(images)
    wanted = datetime.strptime(clock, "%H:%M").time()
    time = next((t for t in frames if t.time() == wanted), None)
    if time is None:
        sys.exit(f"No frame at {clock}. Frames come every 5 minutes, 08:05 to 18:05.")
    rows = [number for number, image in enumerate(images) if image.taken_at == time]
    features = load_camera(name)["features"][rows]
    reading = make_reading(busy_probabilities(train_for_camera(name), features), time)
    truth = sum(not images[row].busy for row in rows)
    print(json.dumps(reading))
    print(f"Status: {lot_status(reading['free'], reading['capacity'])}. Labelled as free: {truth}.")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("A", "B"):
        sys.exit("Usage: python -m occupancy.count A 17:05")
    main(sys.argv[1], sys.argv[2])
