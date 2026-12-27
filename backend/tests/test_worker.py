import pytest
from django.core.management import call_command

from core.management.commands import run_worker
from core.timer import Job


@pytest.mark.django_db
def test_worker_runs_its_jobs_and_shows_that_it_is_alive(monkeypatch, tmp_path):
    runs, heartbeat = [], tmp_path / "heartbeat"

    def stop(seconds):
        raise KeyboardInterrupt  # leave the endless loop after the first round

    monkeypatch.setattr(run_worker, "JOBS", [Job("count", 300, lambda: runs.append("count"))])
    monkeypatch.setattr(run_worker, "HEARTBEAT", heartbeat)
    monkeypatch.setattr(run_worker.time, "sleep", stop)
    with pytest.raises(KeyboardInterrupt):
        call_command("run_worker")
    assert runs == ["count"]
    assert heartbeat.exists()
