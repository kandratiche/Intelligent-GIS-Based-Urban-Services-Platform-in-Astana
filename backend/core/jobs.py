"""The jobs of the worker. Stage 3 adds run_weather."""

from django.conf import settings
from django.core.management import call_command

from core.timer import Job

JOBS = [
    Job(
        "run_occupancy", settings.OCCUPANCY_INTERVAL_SECONDS, lambda: call_command("run_occupancy")
    ),
]
