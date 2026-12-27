import os
from datetime import UTC, datetime

import pytest
from django.core.management import call_command
from occupancy.dataset import SlotImage
from occupancy.lot import make_reading
from PIL import Image

from parking import reader, sources
from parking.models import Camera, OccupancyObservation

SLOT_MAP = [
    {"slot": 1, "corners": [[0, 0], [100, 0], [100, 100], [0, 100]]},
    {"slot": 2, "corners": [[100, 0], [200, 0], [200, 100], [100, 100]]},
]


def save_frame(folder, name, colours, age=0):
    """A frame of 200 x 100 pixels with one colour for each slot."""
    frame = Image.new("RGB", (100 * len(colours), 100))
    for i, colour in enumerate(colours):
        frame.paste(colour, (100 * i, 0, 100 * (i + 1), 100))
    path = folder / name
    frame.save(path)
    taken = 1_800_000_000 - age
    os.utime(path, (taken, taken))
    return path


@pytest.fixture
def count_red_as_free(monkeypatch):
    """Stands in for the network: a red slot is free. The real model has its own tests."""

    def count(slots, model_version, taken_at):
        busy = [0.1 if slot.getpixel((75, 75))[0] > 200 else 0.9 for slot in slots]
        return make_reading(busy, taken_at)

    monkeypatch.setattr(reader, "count_free", count)


def test_folder_camera_cuts_the_newest_frame_by_the_slot_map(tmp_path):
    save_frame(tmp_path, "old.png", ["blue", "blue"], age=300)
    save_frame(tmp_path, "new.png", ["red", "green"])
    frame = sources.FolderCamera(tmp_path, SLOT_MAP).next_frame()
    assert [slot.getpixel((75, 75)) for slot in frame.slots] == [(255, 0, 0), (0, 128, 0)]
    assert frame.taken_at == datetime.fromtimestamp(1_800_000_000, UTC)


def test_cut_slot_keeps_its_orientation():
    frame = Image.new("RGB", (100, 100), "white")
    frame.paste("red", (0, 0, 20, 20))  # a mark in the top left corner
    (slot,) = sources.cut_slots(frame, SLOT_MAP[:1])
    assert slot.getpixel((5, 5)) == (255, 0, 0)
    assert slot.getpixel((5, 145)) == slot.getpixel((145, 5)) == (255, 255, 255)


def test_empty_or_missing_folder_gives_no_frame(tmp_path):
    assert sources.FolderCamera(tmp_path, SLOT_MAP).next_frame() is None
    assert sources.FolderCamera(tmp_path / "missing", SLOT_MAP).next_frame() is None


def test_recorded_camera_plays_in_order_and_starts_again(monkeypatch, tmp_path):
    frames = []
    for number in range(3):
        path = save_frame(tmp_path, f"{number}.png", [(number, 0, 0)])
        frames.append([SlotImage(path, "A", 1, datetime(2015, 7, 3), True)])
    monkeypatch.setattr(sources, "recorded_frames", lambda name: frames)
    played = [
        sources.RecordedCamera("A", position).next_frame().slots[0].getpixel((5, 5))[0]
        for position in range(5)
    ]
    assert played == [0, 1, 2, 0, 1]


@pytest.mark.django_db
def test_at_03_one_frame_gives_one_reading_and_is_deleted(make_lot, tmp_path, count_red_as_free):
    lot = make_lot(capacity=2, feed="folder", feed_address=str(tmp_path), slot_map=SLOT_MAP)
    save_frame(tmp_path, "older.png", ["red", "red"], age=60)
    save_frame(tmp_path, "frame.png", ["red", "blue"])
    call_command("run_occupancy")
    reading = OccupancyObservation.objects.get(lot=lot)
    assert (reading.free, reading.source) == (1, "camera")
    assert reading.confidence == pytest.approx(0.9)
    assert reading.observed_at == datetime.fromtimestamp(1_800_000_000, UTC)
    assert list(tmp_path.iterdir()) == []  # NFR-07: no frame is kept


@pytest.mark.django_db
def test_recording_is_marked_as_demo(make_lot, monkeypatch, tmp_path, count_red_as_free):
    path = save_frame(tmp_path, "slot.png", ["red"])
    frames = [[SlotImage(path, "A", 1, datetime(2015, 7, 3), False)]]
    monkeypatch.setattr(sources, "recorded_frames", lambda name: frames)
    lot = make_lot(capacity=1, feed="recording", feed_address="A")
    call_command("run_occupancy")
    assert OccupancyObservation.objects.get(lot=lot).source == "demo"
    assert path.exists()


@pytest.mark.django_db
def test_nfr_09_a_broken_camera_does_not_stop_the_others(make_lot, tmp_path, count_red_as_free):
    good, bad = tmp_path / "good", tmp_path / "bad"
    good.mkdir(), bad.mkdir()
    (bad / "frame.jpg").write_text("not an image")
    save_frame(good, "frame.png", ["red", "red"])
    make_lot("A bad camera", 2, feed="folder", feed_address=str(bad), slot_map=SLOT_MAP)
    works = make_lot("B good camera", 2, feed="folder", feed_address=str(good), slot_map=SLOT_MAP)
    call_command("run_occupancy")
    assert [r.lot_id for r in OccupancyObservation.objects.all()] == [works.id]


@pytest.mark.django_db
def test_a_wrong_slot_map_gives_no_reading(make_lot, tmp_path, count_red_as_free):
    make_lot(capacity=50, feed="folder", feed_address=str(tmp_path), slot_map=SLOT_MAP)
    save_frame(tmp_path, "frame.png", ["red", "red"])
    call_command("run_occupancy")
    assert not OccupancyObservation.objects.exists()


@pytest.mark.django_db
def test_inactive_camera_is_not_read(make_lot, tmp_path, count_red_as_free):
    make_lot(capacity=2, active=False, feed_address=str(tmp_path), slot_map=SLOT_MAP)
    frame = save_frame(tmp_path, "frame.png", ["red", "red"])
    call_command("run_occupancy")
    assert not OccupancyObservation.objects.exists() and frame.exists()


@pytest.mark.django_db
def test_worker_reads_the_cameras(settings):
    from core.jobs import JOBS

    assert [(job.name, job.every_seconds) for job in JOBS] == [("run_occupancy", 300)]
    JOBS[0].run()  # no cameras, no error
    assert not Camera.objects.exists()
