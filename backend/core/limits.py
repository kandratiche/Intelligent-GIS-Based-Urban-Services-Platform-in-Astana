"""Every limit of the project, in one place.

The parking limits live in the PoC package, which knows nothing about Django.
The rest of the backend imports all limits from here.
"""

from datetime import timedelta

from occupancy.lot import FILLING_FROM_PERCENT, FREE_FROM_PERCENT, MAX_READING_AGE

DEFAULT_WIND_THRESHOLD_MS = 15.0  # the administrator can change it, see weather.WeatherSetting
MAX_FORECAST_AGE = timedelta(hours=3)

MAX_REPORT_TEXT = 1000  # characters
MAX_REASON_TEXT = 200
MAX_PHOTO_BYTES = 5 * 1024**2
MAX_PHOTO_PIXELS = 50_000_000  # a small file can unpack into a huge picture
PHOTO_SIDE = 1600  # a stored photo is not larger than this, in pixels

__all__ = [
    "DEFAULT_WIND_THRESHOLD_MS",
    "FILLING_FROM_PERCENT",
    "FREE_FROM_PERCENT",
    "MAX_FORECAST_AGE",
    "MAX_PHOTO_BYTES",
    "MAX_PHOTO_PIXELS",
    "MAX_READING_AGE",
    "MAX_REASON_TEXT",
    "MAX_REPORT_TEXT",
    "PHOTO_SIDE",
]
