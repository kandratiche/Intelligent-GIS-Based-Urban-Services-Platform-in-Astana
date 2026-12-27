"""Download CNRPark and list its images.

    python -m occupancy.dataset

Every image is one parking slot at one moment. The label is the folder name,
and the file name holds the time and the slot number:

    A/busy/20150703_1425_32.jpg  ->  camera A, busy, 3 July 2015 14:25, slot 32

The dataset page does not state a licence, so the images stay out of Git.
"""

import hashlib
import shutil
import urllib.request
import zipfile
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

URL = (
    "https://github.com/fabiocarrara/deep-parking/releases/download/archive/"
    "CNRPark-Patches-150x150.zip"
)
SHA256 = "2dc9b13892595e599e1f5025ddcce08ef7287babbb978670580c60abd86c5fdb"
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
IMAGES_DIR = DATA_DIR / "cnrpark"
# What the model counted in every recorded frame, written by occupancy.train.
RECORDED_COUNTS = DATA_DIR.parent / "results" / "recorded_counts.json"


@dataclass(frozen=True)
class SlotImage:
    path: Path
    camera: str
    slot: int
    taken_at: datetime
    busy: bool


def parse_path(path):
    """Read the camera, label, time and slot from an image path."""
    path = Path(path)
    label, camera = path.parent.name, path.parent.parent.name
    if label not in ("busy", "free") or camera not in ("A", "B"):
        raise ValueError(f"Not a CNRPark path: {path}")
    day, clock, slot = path.stem.split("_")
    return SlotImage(
        path=path,
        camera=camera,
        slot=int(slot),
        taken_at=datetime.strptime(day + clock, "%Y%m%d%H%M"),
        busy=label == "busy",
    )


def download(images_dir=IMAGES_DIR):
    """Download and unpack the images once. Later calls do nothing."""
    if images_dir.exists():
        return images_dir
    images_dir.parent.mkdir(parents=True, exist_ok=True)
    archive = images_dir.parent / "cnrpark.zip"
    print(f"Downloading {URL}")
    with urllib.request.urlopen(URL, timeout=60) as response, archive.open("wb") as file:
        shutil.copyfileobj(response, file)

    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    if digest != SHA256:
        raise RuntimeError(f"The archive has changed. SHA-256 is {digest}")

    # Unpack next to the target and rename at the end, so an interrupted run
    # never leaves a half-filled folder that looks complete.
    unpacked = images_dir.parent / "unpacking"
    shutil.rmtree(unpacked, ignore_errors=True)
    with zipfile.ZipFile(archive) as file:
        file.extractall(unpacked)
    unpacked.rename(images_dir)
    archive.unlink()
    return images_dir


def load_images(camera, images_dir=IMAGES_DIR):
    """All images of one camera, ordered by time and slot."""
    images = [parse_path(path) for path in (images_dir / camera).glob("*/*.jpg")]
    if not images:
        raise FileNotFoundError("No images found. Run: python -m occupancy.dataset")
    return sorted(images, key=lambda image: (image.taken_at, image.slot))


def group_into_frames(images):
    """Put images with the same time together. Returns {time: [images]} in time order."""
    frames = defaultdict(list)
    for image in images:
        frames[image.taken_at].append(image)
    return dict(sorted(frames.items()))


def frame_numbers(images):
    """The number of the frame each image belongs to, counted from 0 in time order."""
    times = sorted({image.taken_at for image in images})
    number = {time: position for position, time in enumerate(times)}
    return [number[image.taken_at] for image in images]


def split_day(frame_count):
    """First half of the day for calibration, second half for the test."""
    middle = frame_count // 2
    return list(range(middle)), list(range(middle, frame_count))


if __name__ == "__main__":
    download()
    for name in ("A", "B"):
        camera_images = load_images(name)
        camera_frames = group_into_frames(camera_images)
        slots = {image.slot for image in camera_images}
        busy = sum(image.busy for image in camera_images)
        print(
            f"Camera {name}: {len(camera_images)} images, {len(camera_frames)} frames, "
            f"{len(slots)} slots, {busy} busy, {len(camera_images) - busy} free"
        )
