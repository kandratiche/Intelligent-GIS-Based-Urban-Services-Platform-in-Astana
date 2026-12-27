from datetime import datetime

import pytest

from occupancy.dataset import frame_numbers, group_into_frames, parse_path


def test_path_gives_camera_label_time_and_slot():
    image = parse_path("data/cnrpark/A/busy/20150703_1425_32.jpg")
    assert (image.camera, image.busy, image.slot) == ("A", True, 32)
    assert image.taken_at == datetime(2015, 7, 3, 14, 25)


def test_free_folder_means_not_busy():
    assert parse_path("B/free/20150708_0805_1.jpg").busy is False


@pytest.mark.parametrize("path", ["A/unknown/20150703_1425_32.jpg", "C/busy/20150703_1425_32.jpg"])
def test_unknown_folders_are_rejected(path):
    with pytest.raises(ValueError):
        parse_path(path)


def test_images_with_the_same_time_form_one_frame():
    names = ["A/busy/20150703_0810_1.jpg", "A/free/20150703_0805_1.jpg", "A/busy/20150703_0805_2.jpg"]
    frames = group_into_frames([parse_path(name) for name in names])
    assert [len(images) for images in frames.values()] == [2, 1]
    assert list(frames) == sorted(frames)


def test_frames_are_numbered_in_time_order():
    names = ["A/busy/20150703_0810_1.jpg", "A/free/20150703_0805_1.jpg", "A/busy/20150703_0805_2.jpg"]
    assert frame_numbers([parse_path(name) for name in names]) == [1, 0, 0]
