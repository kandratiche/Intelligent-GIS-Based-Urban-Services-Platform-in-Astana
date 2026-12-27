import logging

from django.core.management.base import BaseCommand

from parking.models import Camera
from parking.reader import read_camera

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Reads one frame from every active camera and stores the number of free places."

    def handle(self, *args, **options):
        for camera in Camera.objects.filter(active=True).select_related("lot"):
            try:
                read_camera(camera)
            except Exception:
                # One broken camera must not stop the others (NFR-09).
                logger.exception("%s: the camera could not be read", camera.lot.name)
