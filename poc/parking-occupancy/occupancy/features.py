"""Turn slot images into numbers.

    python -m occupancy.features A

Two descriptions of the same image:
- 576 features from MobileNetV3-Small, trained on ImageNet and not changed by us
- one number for the baseline without AI: the share of pixels that lie on an edge
"""

import sys

import numpy as np
import torch
from PIL import Image
from torchvision.models import MobileNet_V3_Small_Weights, mobilenet_v3_small

from occupancy.dataset import DATA_DIR, frame_numbers, load_images, split_day

IMAGE_SIZE = 224
BATCH_SIZE = 64
IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)

EDGE_STEP = 0.1  # a brightness change that counts as an edge, on a 0-1 scale
HAZE_GREY = 0.85
# Share of the image replaced with grey. 0.6 was fixed before the first measurement,
# 0.8 and 0.9 were added after it, to find the level where counting breaks.
HAZE_LEVELS = (0.6, 0.8, 0.9)


def load_network(pretrained=True):
    """MobileNetV3-Small without its last layers, so it returns features, not classes."""
    weights = MobileNet_V3_Small_Weights.IMAGENET1K_V1 if pretrained else None
    network = mobilenet_v3_small(weights=weights)
    network.classifier = torch.nn.Identity()
    return network.eval()


def to_numbers(image):
    """An image as numbers from 0 to 1, in the size the network expects."""
    resized = image.convert("RGB").resize((IMAGE_SIZE, IMAGE_SIZE), Image.BILINEAR)
    return np.asarray(resized, dtype=np.float32) / 255


def read_image(path):
    with Image.open(path) as image:
        return to_numbers(image)


def add_haze(image, level):
    """Simulated haze: mix the image with light grey, which lowers the contrast."""
    return image * (1 - level) + HAZE_GREY * level


def edge_share(image):
    """Share of pixels where the brightness changes sharply."""
    down, right = np.gradient(image.mean(axis=2))
    return float((np.hypot(down, right) > EDGE_STEP).mean())


def network_features(images, network):
    """One row of 576 features for each image."""
    batch = (np.stack(images) - IMAGENET_MEAN) / IMAGENET_STD
    with torch.inference_mode():
        return network(torch.from_numpy(batch.transpose(0, 3, 1, 2))).numpy()


def describe(paths, network, haze=0):
    """Features and edge shares for a list of image files, with haze if it is not 0."""
    features, edges = [], []
    for start in range(0, len(paths), BATCH_SIZE):
        images = [read_image(path) for path in paths[start : start + BATCH_SIZE]]
        if haze:
            images = [add_haze(image, haze) for image in images]
        features.append(network_features(images, network))
        edges.extend(edge_share(image) for image in images)
    return np.concatenate(features), np.array(edges)


def camera_features(camera):
    """Features of a whole camera, computed once and kept in data/.

    Haze is needed for the test only, so `haze_0.6` and the others hold just the
    images from the second half of the day.
    """
    cache = DATA_DIR / f"features_{camera}.npz"
    if not cache.exists():
        images = load_images(camera)
        numbers = frame_numbers(images)
        _, afternoon = split_day(max(numbers) + 1)
        test_paths = [i.path for i, number in zip(images, numbers) if number in afternoon]
        network = load_network()
        features, edges = describe([image.path for image in images], network)
        hazy = {f"haze_{level}": describe(test_paths, network, level)[0] for level in HAZE_LEVELS}
        np.savez(cache, features=features, edges=edges, **hazy)
    with np.load(cache) as saved:
        return {name: saved[name] for name in saved.files}


if __name__ == "__main__":
    for name in sys.argv[1:] or ("A", "B"):
        print(name, camera_features(name)["features"].shape)
