from django.urls import path

from accounts.views import me, register, sign_in, sign_out
from core.views import health
from parking.views import lot_history, lots

urlpatterns = [
    path("api/health", health),
    path("api/parking/lots", lots),
    path("api/parking/lots/<int:lot_id>/history", lot_history),
    path("api/auth/me", me),
    path("api/auth/register", register),
    path("api/auth/login", sign_in),
    path("api/auth/logout", sign_out),
]
