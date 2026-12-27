from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models
from django.db.models.functions import Now


class UserManager(BaseUserManager):
    def create_user(self, email, password, **fields):
        user = self.model(email=self.normalize_email(email).lower(), **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user


class User(AbstractBaseUser):
    """An account. A visitor has none."""

    class Role(models.TextChoices):
        CITIZEN = "citizen"
        ADMINISTRATOR = "administrator"

    class Language(models.TextChoices):
        KAZAKH = "kk"
        RUSSIAN = "ru"
        ENGLISH = "en"

    email = models.EmailField(unique=True)
    password = models.CharField(max_length=128, db_column="password_hash")
    role = models.CharField(max_length=20, choices=Role, db_default=Role.CITIZEN)
    language = models.CharField(max_length=2, choices=Language, db_default=Language.ENGLISH)
    created_at = models.DateTimeField(db_default=Now())
    # Consent to the processing of personal data. Empty for accounts made by a command.
    consented_at = models.DateTimeField(null=True, blank=True)
    last_login = None  # not needed, so we do not store it

    objects = UserManager()
    USERNAME_FIELD = "email"

    class Meta:
        db_table = "app_user"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(role__in=["citizen", "administrator"]), name="user_role_known"
            ),
            models.CheckConstraint(
                condition=models.Q(language__in=["kk", "ru", "en"]), name="user_language_known"
            ),
        ]
