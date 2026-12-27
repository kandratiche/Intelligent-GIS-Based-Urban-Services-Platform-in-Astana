"""Two accounts for the demonstration. Their password comes from DEMO_PASSWORD in .env."""

from accounts.models import User

CITIZEN = "citizen@example.test"
ADMINISTRATOR = "admin@example.test"


def seed_accounts(password):
    accounts = []
    for email, role in ((CITIZEN, User.Role.CITIZEN), (ADMINISTRATOR, User.Role.ADMINISTRATOR)):
        user = User.objects.filter(email=email).first() or User(email=email)
        user.role = role
        user.set_password(password)
        user.save()
        accounts.append(user)
    return accounts
