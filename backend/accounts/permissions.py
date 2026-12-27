from rest_framework.permissions import IsAuthenticated

from accounts.models import User


class IsAdministrator(IsAuthenticated):
    """A visitor gets 401, a citizen gets 403 (FR-18)."""

    def has_permission(self, request, view):
        return (
            super().has_permission(request, view)
            and request.user.role == User.Role.ADMINISTRATOR
        )
