from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from accounts.forms import EMAIL_TAKEN, RegistrationForm, SignInForm
from accounts.models import User


def describe_user(user):
    return {"email": user.email, "role": user.role} if user.is_authenticated else None


@never_cache
@ensure_csrf_cookie  # the client asks this first, so it always has the cookie for its forms
@api_view(["GET"])
@permission_classes([AllowAny])
def me(request):
    return Response({"user": describe_user(request.user)})


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    """A new citizen. The role is never taken from the request."""
    form = RegistrationForm(data=request.data)
    form.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            user = User.objects.create_user(
                form.validated_data["email"],
                form.validated_data["password"],
                consented_at=timezone.now(),
            )
    except IntegrityError as error:  # the same email came twice at the same moment
        raise ValidationError({"email": [EMAIL_TAKEN]}) from error
    login(request._request, user)
    return Response({"user": describe_user(user)}, status=201)


@api_view(["POST"])
@permission_classes([AllowAny])
def sign_in(request):
    form = SignInForm(data=request.data)
    form.is_valid(raise_exception=True)
    user = authenticate(
        request._request,
        username=form.validated_data["email"].lower(),
        password=form.validated_data["password"],
    )
    if user is None:  # one answer for both cases, so nobody learns which emails exist here
        return Response({"detail": "The email or the password is wrong."}, status=400)
    login(request._request, user)
    return Response({"user": describe_user(user)})


@api_view(["POST"])
@permission_classes([AllowAny])
def sign_out(request):
    logout(request._request)
    return Response(status=204)
