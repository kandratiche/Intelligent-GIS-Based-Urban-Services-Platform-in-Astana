from django.urls import path

from accounts.views import me, register, sign_in, sign_out
from core.views import health
from hazards.views import hazard, hazard_photo, hazards, my_reports
from moderation.views import decisions, queue
from parking.views import lot_history, lots

urlpatterns = [
    path("api/health", health),
    path("api/parking/lots", lots),
    path("api/parking/lots/<int:lot_id>/history", lot_history),
    path("api/auth/me", me),
    path("api/auth/register", register),
    path("api/auth/login", sign_in),
    path("api/auth/logout", sign_out),
    path("api/hazards", hazards),
    path("api/hazards/mine", my_reports),
    path("api/hazards/<int:hazard_id>", hazard),
    path("api/hazards/<int:hazard_id>/photo", hazard_photo),
    path("api/moderation/queue", queue),
    path("api/moderation/decisions", decisions),
]
