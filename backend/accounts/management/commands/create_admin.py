from getpass import getpass

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User


class Command(BaseCommand):
    help = "Creates an administrator. Nobody can become one through the website."

    def add_arguments(self, parser):
        parser.add_argument("email")

    def handle(self, email, **options):
        if User.objects.filter(email=email.lower()).exists():
            raise CommandError(f"{email} already has an account")
        password = getpass("Password: ")
        try:
            validate_password(password)
        except ValidationError as error:
            raise CommandError(" ".join(error.messages)) from error
        User.objects.create_user(email, password, role=User.Role.ADMINISTRATOR)
        self.stdout.write(f"{email} is an administrator")
