"""The bridge to the PoC package. Torch loads only here, so the API starts without it."""

from functools import lru_cache


@lru_cache
def network():
    from occupancy.features import load_network

    return load_network()


def count_free(slots, model_version, taken_at):
    """Count the free places in the images of one frame (FR-03)."""
    from occupancy.features import network_features, to_numbers
    from occupancy.lot import make_reading
    from occupancy.model import busy_probabilities, load_model, model_path

    features = network_features([to_numbers(slot) for slot in slots], network())
    model = load_model(model_path(model_version))
    return make_reading(busy_probabilities(model, features), taken_at)
