"""Checks what people send to the account addresses."""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from accounts.models import User

EMAIL_TAKEN = "This email already has an account."


class RegistrationForm(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False)
    consent = serializers.BooleanField()

    def validate_email(self, email):
        email = email.lower()  # Anna@mail.kz and anna@mail.kz are one person
        if User.objects.filter(email=email).exists():
            raise serializers.ValidationError(EMAIL_TAKEN)
        return email

    def validate_password(self, password):
        try:
            validate_password(password)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return password

    def validate_consent(self, consent):
        if not consent:
            raise serializers.ValidationError("We cannot make an account without your consent.")
        return consent


class SignInForm(serializers.Serializer):
    email = serializers.CharField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False)
