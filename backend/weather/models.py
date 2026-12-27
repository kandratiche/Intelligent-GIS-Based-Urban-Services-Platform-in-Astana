from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Now

from core.limits import DEFAULT_WIND_THRESHOLD_MS


class WeatherAlert(models.Model):
    gust_ms = models.FloatField()
    threshold_ms = models.FloatField()  # the threshold at that moment, it can change later
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    provider = models.CharField(max_length=100)
    updated_at = models.DateTimeField(db_default=Now())

    class Meta:
        db_table = "weather_alert"
        constraints = [
            models.CheckConstraint(condition=Q(threshold_ms__gt=0), name="alert_threshold_positive"),
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="alert_ends_after_start"
            ),
            models.CheckConstraint(
                condition=Q(gust_ms__gte=F("threshold_ms")), name="alert_reaches_threshold"
            ),
        ]


class WeatherSetting(models.Model):
    """One row with id 1. The migration creates it, the administrator changes it (FR-13)."""

    id = models.PositiveSmallIntegerField(primary_key=True, db_default=1)
    wind_threshold_ms = models.FloatField(db_default=DEFAULT_WIND_THRESHOLD_MS)
    updated_at = models.DateTimeField(db_default=Now())
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True
    )

    class Meta:
        db_table = "weather_setting"
        constraints = [
            models.CheckConstraint(condition=Q(id=1), name="weather_setting_one_row"),
            models.CheckConstraint(
                condition=Q(wind_threshold_ms__gt=0), name="wind_threshold_positive"
            ),
        ]


class WeatherForecast(models.Model):
    """The last loaded forecast, one row with id 1. Its age tells if we may show it (FR-14)."""

    id = models.PositiveSmallIntegerField(primary_key=True, db_default=1)
    provider = models.CharField(max_length=100)
    hourly_gusts = models.JSONField()  # [{"time": "...", "gust_ms": 12.3}, ...]
    loaded_at = models.DateTimeField()

    class Meta:
        db_table = "weather_forecast"
        constraints = [
            models.CheckConstraint(condition=Q(id=1), name="weather_forecast_one_row"),
        ]
