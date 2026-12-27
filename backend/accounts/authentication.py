from rest_framework.authentication import SessionAuthentication


class SessionWithCsrf(SessionAuthentication):
    """The Django session. It differs from the class of DRF in two points:

    - CSRF is checked for visitors too, so signing in and registering are protected
    - a visitor gets 401 on a closed address, not 403 (FR-18)
    """

    def authenticate(self, request):
        self.enforce_csrf(request)  # reading (GET) always passes
        user = request._request.user
        return (user, None) if user.is_authenticated else None

    def authenticate_header(self, request):
        return "Session"  # without this header DRF answers 403 instead of 401
