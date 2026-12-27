"""Every limit of the project, in one place.

The parking limits live in the PoC package, which knows nothing about Django.
The rest of the backend imports all limits from here.
"""

from datetime import timedelta

from occupancy.lot import FILLING_FROM_PERCENT, FREE_FROM_PERCENT, MAX_READING_AGE

DEFAULT_WIND_THRESHOLD_MS = 15.0  # the administrator can change it, see weather.WeatherSetting
MAX_FORECAST_AGE = timedelta(hours=3)

__all__ = [
    "DEFAULT_WIND_THRESHOLD_MS",
    "FILLING_FROM_PERCENT",
    "FREE_FROM_PERCENT",
    "MAX_FORECAST_AGE",
    "MAX_READING_AGE",
]
