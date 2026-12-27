"""Where the frames come from. Both sources answer the same two calls:

next_frame()    the slots of one frame as images, or None when there is nothing new
discard(frame)  called after counting, so that a frame of a real camera is not kept (NFR-07)
"""

from dataclasses import dataclass
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from django.utils import timezone
from occupancy.dataset import group_into_frames, load_images
from PIL import Image


@dataclass
class Frame:
    slots: list  # one image for each parking slot
    taken_at: datetime
    file: Path | None = None


@lru_cache
def recorded_frames(name):
    return list(group_into_frames(load_images(name)).values())


class RecordedCamera:
    """Plays the CNRPark frames in order and starts again after the last one.

    A played frame gets the present time: this is a demo, not a reading of the past.
    """

    def __init__(self, name, position):
        self.name, self.position = name, position

    def next_frame(self):
        frames = recorded_frames(self.name)
        images = frames[self.position % len(frames)]
        return Frame([open_image(image.path) for image in images], timezone.now())

    def discard(self, frame):
        """The recording is a public dataset, so it stays."""


class FolderCamera:
    """Takes the newest frame that a real camera has saved to a folder."""

    def __init__(self, folder, slot_map):
        self.folder, self.slot_map = Path(folder), slot_map

    def next_frame(self):
        files = [f for f in self.folder.glob("*") if f.suffix.lower() in (".jpg", ".jpeg", ".png")]
        if not files:
            return None
        newest = max(files, key=lambda f: f.stat().st_mtime)
        taken_at = datetime.fromtimestamp(newest.stat().st_mtime, UTC)
        return Frame(cut_slots(open_image(newest), self.slot_map), taken_at, newest)

    def discard(self, frame):
        """Delete the counted frame and the older ones that were never counted."""
        limit = frame.file.stat().st_mtime
        for file in self.folder.glob("*"):
            if file.is_file() and file.stat().st_mtime <= limit:
                file.unlink()


def open_image(path):
    with Image.open(path) as image:
        return image.convert("RGB")


def cut_slots(frame, slot_map, size=150):
    """Cut every slot out of the frame and straighten it to a square.

    slot_map: [{"slot": 1, "corners": [top left, top right, bottom right, bottom left]}, ...]
    """
    slots = []
    for slot in slot_map:
        top_left, top_right, bottom_right, bottom_left = slot["corners"]
        corners = (*top_left, *bottom_left, *bottom_right, *top_right)  # the order of Pillow
        slots.append(frame.transform((size, size), Image.Transform.QUAD, corners, Image.BILINEAR))
    return slots
