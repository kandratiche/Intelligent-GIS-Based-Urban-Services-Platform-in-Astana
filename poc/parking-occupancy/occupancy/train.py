"""Train the models that the worker uses, and count every recorded frame once.

    python -m occupancy.train

Writes models/cnrpark-A.npz and models/cnrpark-B.npz, one model for each camera,
and results/recorded_counts.json, which `manage.py seed_demo` uses as history.
"""

import json

from occupancy.count import train_for_camera
from occupancy.dataset import RECORDED_COUNTS
from occupancy.evaluate import load_camera
from occupancy.model import MODELS_DIR, busy_probabilities, load_model, model_path, save_model


if __name__ == "__main__":
    MODELS_DIR.mkdir(exist_ok=True)
    counts = {}
    for name in ("A", "B"):
        path = model_path(f"cnrpark-{name}")
        save_model(train_for_camera(name), path)
        camera = load_camera(name)
        is_free = busy_probabilities(load_model(path), camera["features"]) < 0.5
        counts[name] = {
            "capacity": camera["capacity"],
            "free": [int(is_free[camera["frame"] == i].sum()) for i in range(camera["frame_count"])],
        }
        print(f"Camera {name}: {path.name}, {camera['frame_count']} frames counted")
    RECORDED_COUNTS.write_text(json.dumps(counts) + "\n", encoding="utf-8", newline="\n")
