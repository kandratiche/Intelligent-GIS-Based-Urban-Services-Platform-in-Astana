import logging

from core.timer import Job, run_due_jobs


def test_job_runs_at_once_and_then_after_its_interval():
    runs, last_started = [], {}
    job = Job("count", every_seconds=300, run=lambda: runs.append("run"))
    for now in (0, 5, 299, 300, 305):
        run_due_jobs([job], last_started, now)
    assert len(runs) == 2


def test_failed_job_does_not_stop_the_others(caplog):
    runs = []

    def fail():
        raise RuntimeError("camera is off")

    jobs = [Job("broken", 60, fail), Job("weather", 60, lambda: runs.append("weather"))]
    with caplog.at_level(logging.ERROR):
        run_due_jobs(jobs, {}, now=0)
    assert runs == ["weather"]
    assert "Job broken failed" in caplog.text


def test_failed_job_waits_for_its_next_turn():
    runs, last_started = [], {}

    def fail():
        runs.append("try")
        raise RuntimeError

    for now in (0, 5, 60):
        run_due_jobs([Job("broken", 60, fail)], last_started, now)
    assert len(runs) == 2
