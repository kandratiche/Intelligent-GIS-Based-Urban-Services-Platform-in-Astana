import logging
import tempfile
import time
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import close_old_connections

from core.jobs import JOBS
from core.timer import run_due_jobs

logger = logging.getLogger(__name__)

# Docker looks at the age of this file (/tmp/worker-heartbeat) to see that the worker is alive.
HEARTBEAT = Path(tempfile.gettempdir()) / "worker-heartbeat"
STEP_SECONDS = 5


class Command(BaseCommand):
    help = "Runs the timer jobs until it is stopped."

    def handle(self, *args, **options):
        logger.info("Worker started with %d jobs", len(JOBS))
        last_started = {}
        while True:
            close_old_connections()  # reconnect after the database was restarted
            run_due_jobs(JOBS, last_started, time.monotonic())
            HEARTBEAT.touch()
            time.sleep(STEP_SECONDS)
