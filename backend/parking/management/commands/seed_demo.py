import json
from datetime import timedelta

from django.conf import settings
from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from occupancy.dataset import RECORDED_COUNTS

from accounts.demo import seed_accounts
from hazards.demo import seed_reports
from parking.models import Camera, OccupancyObservation, ParkingLot

STEP = timedelta(minutes=5)
HISTORY = 96  # readings before now, eight hours
SILENT_FOR = timedelta(minutes=14)  # the third lot shows "Data outdated"

# The points are in Astana, the recordings are from a car park in Italy.
LOTS = [
    # name, longitude, latitude, recording, does the camera still work
    ("Khan Shatyr lot", 71.4036, 51.1325, "A", True),
    ("Esil Boulevard lot", 71.4155, 51.1455, "B", True),
    ("Station Square lot", 71.5290, 51.1130, "A", False),
]


class Command(BaseCommand):
    help = "Creates the demo lots with a fresh history, and with DEMO_PASSWORD also two accounts "\
        "and example reports. Run it again before every demo."

    @transaction.atomic
    def handle(self, *args, **options):
        now = timezone.now()
        recorded = json.loads(RECORDED_COUNTS.read_text(encoding="utf-8"))
        for name, lng, lat, recording, works in LOTS:
            capacity, free = recorded[recording]["capacity"], recorded[recording]["free"]
            lot, _ = ParkingLot.objects.update_or_create(
                name=name, defaults={"capacity": capacity, "location": Point(lng, lat, srid=4326)}
            )
            Camera.objects.update_or_create(
                lot=lot,
                defaults={
                    # A silent camera is a folder where no frames arrive.
                    "feed": Camera.Feed.RECORDING if works else Camera.Feed.FOLDER,
                    "feed_address": recording if works else "no-frames",
                    "slot_map": [],  # CNRPark frames are already cut into slots
                    "model_version": f"cnrpark-{recording}",
                    "calibrated_at": now,
                    "active": True,
                },
            )
            # Only demo readings are replaced. Readings of a real camera stay.
            lot.observations.filter(source=OccupancyObservation.Source.DEMO).delete()
            last = now if works else now - SILENT_FOR
            OccupancyObservation.objects.bulk_create(
                OccupancyObservation(
                    lot=lot,
                    free=free[i],
                    source=OccupancyObservation.Source.DEMO,
                    observed_at=last - (HISTORY - 1 - i) * STEP,
                )
                for i in range(HISTORY)
            )
        self.stdout.write(f"{len(LOTS)} demo lots are ready")
        if settings.DEMO_PASSWORD:
            citizen, administrator = seed_accounts(settings.DEMO_PASSWORD)
            seed_reports(citizen, administrator)
            self.stdout.write(f"Demo accounts: {citizen.email}, {administrator.email}")
