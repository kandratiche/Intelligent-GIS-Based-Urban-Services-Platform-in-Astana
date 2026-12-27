"""Rules for one parking lot: status, age of a reading, and the reading itself.

These limits are the only copy in the project. The backend imports them.
"""

from datetime import timedelta

FREE_FROM_PERCENT = 30
FILLING_FROM_PERCENT = 10
MAX_READING_AGE = timedelta(minutes=10)


def lot_status(free, capacity):
    """FR-02: free from 30% of places, filling from 10%, full below 10%."""
    if capacity <= 0:
        raise ValueError("Capacity must be positive")
    if not 0 <= free <= capacity:
        raise ValueError("Free places must be between 0 and the capacity")
    # Whole numbers only: 0.1 * 3 is not exactly 0.3 in floating point.
    if free * 100 >= FREE_FROM_PERCENT * capacity:
        return "free"
    if free * 100 >= FILLING_FROM_PERCENT * capacity:
        return "filling"
    return "full"


def is_outdated(observed_at, now):
    """FR-04: a reading of exactly 10 minutes is still current, an older one is not."""
    return now - observed_at > MAX_READING_AGE


def make_reading(busy_probabilities, observed_at):
    """FR-03: turn the slot probabilities of one frame into one JSON-ready record.

    The confidence is the mean certainty of the slot decisions: 0.5 is a guess, 1 is sure.
    """
    if len(busy_probabilities) == 0:
        raise ValueError("A frame needs at least one slot")
    # Plain floats: the model returns numpy numbers, and JSON does not accept them.
    probabilities = [float(p) for p in busy_probabilities]
    certainty = [max(p, 1 - p) for p in probabilities]
    return {
        "free": sum(p < 0.5 for p in probabilities),
        "capacity": len(probabilities),
        "confidence": round(sum(certainty) / len(certainty), 3),
        "observed_at": observed_at.isoformat(),
    }
