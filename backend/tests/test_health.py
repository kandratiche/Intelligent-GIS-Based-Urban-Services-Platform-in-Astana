import pytest
from django.db import OperationalError


@pytest.mark.django_db
def test_health_is_ok_for_a_visitor(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_reports_a_database_that_does_not_answer(client, monkeypatch):
    def fail():
        raise OperationalError("connection refused")

    monkeypatch.setattr("core.views.connection.cursor", fail)
    response = client.get("/api/health")
    assert response.status_code == 503
    assert response.json()["database"] == "unavailable"
    assert "refused" not in response.content.decode()  # details stay in the log
