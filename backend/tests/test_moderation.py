import pytest

from hazards.models import HazardReport
from moderation.models import ModerationDecision


@pytest.fixture
def decide(signed_in, administrator):
    browser = signed_in(administrator)

    def send(report, decision, **fields):
        data = {"hazard": report.id, "decision": decision} | fields
        return browser.post("/api/moderation/decisions", data, content_type="application/json")

    return send


def test_at_09_an_approved_report_is_public_at_once(client, decide, make_report, administrator):
    report = make_report()
    answer = decide(report, "approve", severity="high")
    assert answer.status_code == 201
    [public] = client.get("/api/hazards").json()["hazards"]
    assert (public["id"], public["severity"]) == (report.id, "high")

    decision = ModerationDecision.objects.get()
    assert (decision.hazard, decision.decision) == (report, "approve")
    assert decision.moderator == administrator
    assert decision.decided_at is not None


def test_at_09_a_rejected_report_stays_hidden(client, decide, make_report):
    decide(make_report(), "reject", reason="No such place")
    assert client.get("/api/hazards").json() == {"hazards": []}
    assert ModerationDecision.objects.get().reason == "No such place"


def test_at_09_withdrawing_takes_the_report_off_the_map_and_keeps_both_decisions(
    client, decide, make_report
):
    report = make_report()
    decide(report, "approve")
    decide(report, "withdraw", reason="The ice is gone")
    assert client.get("/api/hazards").json() == {"hazards": []}
    assert client.get(f"/api/hazards/{report.id}").status_code == 404
    kept = ModerationDecision.objects.order_by("id").values_list("decision", flat=True)
    assert list(kept) == ["approve", "withdraw"]


@pytest.mark.parametrize(
    ("status", "decision"),
    [
        ("approved", "approve"),
        ("approved", "reject"),
        ("rejected", "approve"),
        ("rejected", "withdraw"),
        ("pending", "withdraw"),
    ],
)
def test_a_decision_that_does_not_fit_the_status_changes_nothing(
    decide, make_report, status, decision
):
    report = make_report(status)
    assert decide(report, decision).status_code == 409
    report.refresh_from_db()
    assert report.status == status
    assert not ModerationDecision.objects.exists()


def test_the_severity_changes_only_with_an_approval(decide, make_report):
    report = make_report()
    decide(report, "reject", severity="high")
    report.refresh_from_db()
    assert report.severity == "medium"


def test_wrong_decisions_are_rejected(decide, make_report):
    report = make_report()
    assert decide(report, "publish").status_code == 400
    assert decide(report, "approve", severity="huge").status_code == 400
    assert decide(report, "reject", reason="x" * 201).status_code == 400
    HazardReport.objects.all().delete()
    assert decide(report, "approve").status_code == 400


def test_at_10_the_author_sees_the_decision_and_the_reason(signed_in, citizen, decide, make_report):
    report = make_report()
    author = signed_in(citizen)

    def seen():
        [mine] = author.get("/api/hazards/mine").json()["reports"]
        return mine["status"], mine["decision"], mine["reason"]

    assert seen() == ("pending", None, "")
    decide(report, "approve")
    assert seen() == ("approved", "approve", "")
    decide(report, "withdraw", reason="Fixed")
    assert seen() == ("rejected", "withdraw", "Fixed")


def test_the_queue_shows_pending_reports_the_oldest_first(signed_in, administrator, make_report):
    first, second = make_report(), make_report(category="flood")
    make_report("approved")
    make_report("rejected")
    items = signed_in(administrator).get("/api/moderation/queue").json()["items"]
    assert [(item["kind"], item["id"]) for item in items] == [
        ("hazard", first.id),
        ("hazard", second.id),
    ]


def test_only_a_report_that_is_public_can_be_withdrawn(signed_in, administrator, decide, make_report):
    report = make_report()
    decide(report, "approve")

    def latest():
        answer = signed_in(administrator).get("/api/moderation/decisions").json()["decisions"]
        return [(decision["decision"], decision["can_withdraw"]) for decision in answer]

    assert latest() == [("approve", True)]
    decide(report, "withdraw")
    assert latest() == [("withdraw", False), ("approve", False)]


def test_my_reports_need_the_same_number_of_queries_for_any_number(
    signed_in, citizen, make_report, django_assert_num_queries
):
    browser = signed_in(citizen)
    for _ in range(3):
        make_report()
    with django_assert_num_queries(4):  # session, user, reports, decisions
        browser.get("/api/hazards/mine")


@pytest.mark.parametrize("address", ["/api/moderation/queue", "/api/moderation/decisions"])
def test_at_18_only_an_administrator_opens_moderation(
    client, signed_in, citizen, administrator, address
):
    assert client.get(address).status_code == 401
    assert client.post(address).status_code == 401
    assert signed_in(citizen).get(address).status_code == 403
    assert signed_in(citizen).post(address).status_code == 403
    assert signed_in(administrator).get(address).status_code == 200
