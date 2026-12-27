from django.urls import path

from core.views import health
from parking.views import lot_history, lots

urlpatterns = [
    path("api/health", health),
    path("api/parking/lots", lots),
    path("api/parking/lots/<int:lot_id>/history", lot_history),
]
