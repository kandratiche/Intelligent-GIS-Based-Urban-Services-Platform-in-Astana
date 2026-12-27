import pytest
from django.core.management import CommandError, call_command
from django.test import Client

from accounts.models import User

NEW = {"email": "Anna@Example.test", "password": "three-red-trams", "consent": True}
pytestmark = pytest.mark.django_db


def post(client, address, data):
    return client.post(address, data, content_type="application/json")


def test_a_visitor_registers_and_is_signed_in(client):
    answer = post(client, "/api/auth/register", NEW)
    assert answer.status_code == 201
    assert client.get("/api/auth/me").json() == {
        "user": {"email": "anna@example.test", "role": "citizen"}
    }
    user = User.objects.get()
    assert user.consented_at is not None
    assert user.password != NEW["password"]


def test_the_role_cannot_be_chosen(client):
    post(client, "/api/auth/register", NEW | {"role": "administrator"})
    assert User.objects.get().role == "citizen"


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"email": "not an email"}, "email"),
        ({"password": "short"}, "password"),
        ({"password": "password"}, "password"),
        ({"consent": False}, "consent"),
        ({"consent": None}, "consent"),
    ],
)
def test_a_wrong_registration_names_the_field(client, change, field):
    answer = post(client, "/api/auth/register", NEW | change)
    assert answer.status_code == 400
    assert list(answer.json()) == [field]
    assert not User.objects.exists()


def test_an_email_has_one_account(client):
    post(client, "/api/auth/register", NEW)
    answer = post(Client(), "/api/auth/register", NEW | {"email": "ANNA@example.test"})
    assert answer.json() == {"email": ["This email already has an account."]}


def test_sign_in_and_sign_out(client, citizen):
    data = {"email": "CITIZEN@example.test", "password": "a-long-password"}
    assert post(client, "/api/auth/login", data).json()["user"]["role"] == "citizen"
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").json() == {"user": None}


def test_a_wrong_password_and_an_unknown_email_look_the_same(client, citizen):
    wrong = post(client, "/api/auth/login", {"email": citizen.email, "password": "x"})
    unknown = post(client, "/api/auth/login", {"email": "nobody@example.test", "password": "x"})
    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json()


def test_forms_need_the_csrf_token_also_for_visitors(citizen):
    client = Client(enforce_csrf_checks=True)
    data = {"email": citizen.email, "password": "a-long-password"}
    assert post(client, "/api/auth/login", data).status_code == 403

    client.get("/api/auth/me")  # brings the cookie
    token = client.cookies["csrftoken"].value
    answer = client.post(
        "/api/auth/login", data, content_type="application/json", headers={"X-CSRFToken": token}
    )
    assert answer.status_code == 200


def test_create_admin(monkeypatch):
    command = "accounts.management.commands.create_admin.getpass"
    monkeypatch.setattr(command, lambda prompt: "three-red-trams")
    call_command("create_admin", "Boss@example.test")
    assert User.objects.get(email="boss@example.test").role == "administrator"
    with pytest.raises(CommandError, match="already has an account"):
        call_command("create_admin", "boss@example.test")

    monkeypatch.setattr(command, lambda prompt: "short")
    with pytest.raises(CommandError, match="too short"):
        call_command("create_admin", "second@example.test")
