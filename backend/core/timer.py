"""A small timer for the worker: which jobs are due, and running them safely."""

import logging
from collections.abc import Callable
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Job:
    name: str
    every_seconds: int
    run: Callable[[], None]


def run_due_jobs(jobs, last_started, now):
    """Run every job whose time has come. `last_started` maps a job name to its last start.

    A failed job is logged and tried again at its next turn. It never stops the
    other jobs (NFR-09).
    """
    for job in jobs:
        started = last_started.get(job.name)
        if started is not None and now - started < job.every_seconds:
            continue
        last_started[job.name] = now
        try:
            job.run()
        except Exception:
            logger.exception("Job %s failed", job.name)
