import pytest

from hazards.models import HazardReport

REPORT = {"category": "flood", "text": "Water in the underpass", "location": "51.164,71.402"}


def test_at_07_a_valid_report_is_saved_as_pending(signed_in, citizen):
    answer = signed_in(citizen).post("/api/hazards", REPORT)
    assert answer.status_code == 201
    assert answer.json()["status"] == "pending"
    report = HazardReport.objects.get()
    assert (report.author, report.category, report.text) == (citizen, "flood", REPORT["text"])
    assert (report.location.y, report.location.x) == (51.164, 71.402)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"location": None}, {"location": ["Choose a point on the map."]}),
        ({"location": "51.1"}, {"location": ["Choose a point on the map."]}),
        ({"location": "nan,nan"}, {"location": ["Choose a point on the map."]}),
        ({"location": "95,71"}, {"location": ["Choose a point on the map."]}),
        ({"text": None}, {"text": ["Write what happened."]}),
        ({"text": "   "}, {"text": ["Write what happened."]}),
        ({"category": "ufo"}, {"category": ["Choose a category."]}),
        (
            {"location": None, "text": ""},
            {"location": ["Choose a point on the map."], "text": ["Write what happened."]},
        ),
    ],
)
def test_at_07_an_incomplete_report_is_rejected_with_a_message(
    signed_in, citizen, change, message
):
    data = {key: value for key, value in (REPORT | change).items() if value is not None}
    answer = signed_in(citizen).post("/api/hazards", data)
    assert answer.status_code == 400
    assert answer.json() == message
    assert not HazardReport.objects.exists()


def test_at_07_a_citizen_cannot_approve_the_own_report(signed_in, citizen):
    signed_in(citizen).post("/api/hazards", REPORT | {"status": "approved", "severity": "high"})
    report = HazardReport.objects.get()
    assert (report.status, report.severity) == ("pending", "medium")


def test_at_08_visitors_see_approved_reports_only(client, make_report):
    make_report("pending")
    make_report("rejected")
    public = make_report("approved")
    assert [hazard["id"] for hazard in client.get("/api/hazards").json()["hazards"]] == [public.id]


@pytest.mark.parametrize("status", ["pending", "rejected"])
def test_at_08_an_unapproved_report_does_not_exist_by_id(
    client, signed_in, citizen, make_report, status
):
    address = f"/api/hazards/{make_report(status).id}"
    assert client.get(address).status_code == 404
    assert signed_in(citizen).get(address).status_code == 404


def test_nfr_07_a_public_report_has_no_author(client, make_report):
    answer = client.get(f"/api/hazards/{make_report('approved').id}").json()
    assert set(answer) == {
        "id", "category", "severity", "text", "lat", "lng", "has_photo", "created_at"
    }  # fmt: skip


def test_at_10_a_citizen_sees_only_own_reports_with_status(
    signed_in, citizen, administrator, make_report
):
    mine = make_report()
    make_report(author=administrator)
    reports = signed_in(citizen).get("/api/hazards/mine").json()["reports"]
    assert [(report["id"], report["status"]) for report in reports] == [(mine.id, "pending")]


def test_at_11_filters_return_exactly_the_matching_reports(client, make_report):
    icy = make_report("approved", category="ice", severity="high").id
    wet = make_report("approved", category="flood", severity="high").id
    cold = make_report("approved", category="ice", severity="low").id
    make_report("pending", category="ice", severity="high")

    def found(query):
        return {hazard["id"] for hazard in client.get(f"/api/hazards?{query}").json()["hazards"]}

    assert found("") == {icy, wet, cold}
    assert found("category=ice") == {icy, cold}
    assert found("severity=high") == {icy, wet}
    assert found("category=ice&severity=high") == {icy}
    assert found("category=construction") == set()
    assert client.get("/api/hazards?severity=huge").status_code == 400


def test_at_18_a_visitor_reads_but_cannot_send(client, db):
    assert client.get("/api/hazards").status_code == 200
    assert client.post("/api/hazards").status_code == 401
    assert client.get("/api/hazards/mine").status_code == 401
