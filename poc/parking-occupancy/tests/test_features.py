import numpy as np
import pytest
from PIL import Image

from occupancy.features import (
    IMAGE_SIZE,
    add_haze,
    describe,
    edge_share,
    load_network,
    network_features,
)


@pytest.fixture(scope="module")
def network():
    # Random weights: the tests check shapes and need no download.
    return load_network(pretrained=False)


def striped_image():
    image = np.zeros((IMAGE_SIZE, IMAGE_SIZE, 3), dtype=np.float32)
    image[::8] = 1
    return image


def test_flat_image_has_no_edges_and_stripes_have_many():
    flat = np.full((IMAGE_SIZE, IMAGE_SIZE, 3), 0.5, dtype=np.float32)
    assert edge_share(flat) == 0
    assert edge_share(striped_image()) > 0.2


def test_haze_lowers_the_contrast_and_stays_in_range():
    image = striped_image()
    hazy = add_haze(image, 0.6)
    assert np.ptp(hazy) == pytest.approx(0.4)
    assert hazy.min() >= 0 and hazy.max() <= 1
    assert image.max() == 1  # the original is not changed


def test_network_returns_576_features_for_each_image(network):
    assert network_features([striped_image(), striped_image()], network).shape == (2, 576)


def test_describe_keeps_the_order_of_files(network, tmp_path):
    flat, stripes = tmp_path / "flat.png", tmp_path / "stripes.png"
    Image.new("RGB", (150, 150), "grey").save(flat)
    Image.fromarray((striped_image() * 255).astype("uint8")).save(stripes)
    features, edges = describe([flat, stripes], network)
    assert features.shape == (2, 576)
    assert edges[0] == 0 and edges[1] > 0
