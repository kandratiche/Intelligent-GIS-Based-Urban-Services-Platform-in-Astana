from django.contrib.gis.db import models
from django.db.models import Q


class ParkingLot(models.Model):
    name = models.CharField(max_length=200)
    capacity = models.PositiveIntegerField()
    location = models.PointField(srid=4326)

    class Meta:
        db_table = "parking_lot"
        constraints = [
            models.CheckConstraint(condition=Q(capacity__gt=0), name="lot_capacity_positive"),
        ]


class Camera(models.Model):
    class Feed(models.TextChoices):
        FOLDER = "folder"  # a real camera that saves its frames to a folder
        RECORDING = "recording"  # CNRPark frames played in order, for the demo

    lot = models.ForeignKey(ParkingLot, on_delete=models.PROTECT, related_name="cameras")
    feed = models.CharField(max_length=10, choices=Feed, db_default=Feed.FOLDER)
    feed_address = models.CharField(max_length=300, db_default="")  # the folder, or "A" or "B"
    slot_map = models.JSONField()  # corners of every parking slot in the frame
    model_version = models.CharField(max_length=100, null=True, blank=True)
    calibrated_at = models.DateTimeField(null=True, blank=True)
    active = models.BooleanField(db_default=False)

    class Meta:
        db_table = "camera"
        constraints = [
            # FR-06: a camera without calibration cannot be activated.
            models.CheckConstraint(
                condition=Q(active=False)
                | Q(calibrated_at__isnull=False, model_version__isnull=False),
                name="camera_active_needs_calibration",
            ),
            models.CheckConstraint(
                condition=Q(feed__in=["folder", "recording"]), name="camera_feed_known"
            ),
        ]


class OccupancyObservation(models.Model):
    """One reading. "free <= capacity" needs two tables, so the code checks it, not the database."""

    class Source(models.TextChoices):
        CAMERA = "camera"  # a real camera in Astana
        DEMO = "demo"  # recorded or invented data

    lot = models.ForeignKey(ParkingLot, on_delete=models.PROTECT, related_name="observations")
    free = models.PositiveIntegerField()
    confidence = models.FloatField(null=True, blank=True)
    source = models.CharField(max_length=10, choices=Source)
    observed_at = models.DateTimeField()

    class Meta:
        db_table = "occupancy_observation"
        indexes = [
            # The map asks for the last reading of each lot.
            models.Index("lot", models.F("observed_at").desc(), name="occupancy_last_reading"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(confidence__gte=0, confidence__lte=1), name="confidence_is_a_share"
            ),
            models.CheckConstraint(
                condition=Q(source__in=["camera", "demo"]), name="observation_source_known"
            ),
        ]
