"""One camera, one frame, one reading."""

import logging

from parking.counting import count_free
from parking.models import Camera, OccupancyObservation
from parking.sources import FolderCamera, RecordedCamera

logger = logging.getLogger(__name__)
Source = OccupancyObservation.Source


def source_for(camera):
    if camera.feed == Camera.Feed.RECORDING:
        # The number of readings so far tells which frame is next. No extra counter to store.
        played = camera.lot.observations.filter(source=Source.DEMO).count()
        return RecordedCamera(camera.feed_address, played)
    return FolderCamera(camera.feed_address, camera.slot_map)


def read_camera(camera):
    """Store a new reading and return it, or return None when the camera has no new frame."""
    source = source_for(camera)
    frame = source.next_frame()
    if frame is None:
        logger.info("%s: no new frame", camera.lot.name)
        return None
    try:
        reading = count_free(frame.slots, camera.model_version, frame.taken_at)
    finally:
        source.discard(frame)

    if reading["capacity"] != camera.lot.capacity:
        raise ValueError(
            f"The frame has {reading['capacity']} slots, the lot has {camera.lot.capacity} places"
        )
    is_demo = camera.feed == Camera.Feed.RECORDING
    observation = OccupancyObservation.objects.create(
        lot=camera.lot,
        free=reading["free"],
        confidence=reading["confidence"],
        source=Source.DEMO if is_demo else Source.CAMERA,
        observed_at=frame.taken_at,
    )
    logger.info("%s: %d of %d free", camera.lot.name, observation.free, camera.lot.capacity)
    return observation
