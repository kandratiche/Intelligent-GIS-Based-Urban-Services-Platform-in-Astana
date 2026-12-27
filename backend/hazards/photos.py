"""Photos of hazard reports. Only the picture itself is kept, never the file of the citizen."""

import uuid
from io import BytesIO
from pathlib import Path

from django.conf import settings
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.serializers import ValidationError

from core.limits import MAX_PHOTO_BYTES, MAX_PHOTO_PIXELS, PHOTO_SIDE

NOT_A_PHOTO = "Choose a JPEG or PNG photo."


def clean_photo(upload):
    """Check the file and draw the picture again as a new JPEG.

    A phone writes the place and the time into the photo. The new file has nothing
    but the pixels, so these data are gone (NFR-07).
    """
    if upload.size > MAX_PHOTO_BYTES:
        raise ValidationError(f"Choose a photo up to {MAX_PHOTO_BYTES // 1024**2} MB.")
    try:
        # The content decides, not the name of the file.
        with Image.open(upload, formats=["JPEG", "PNG"]) as image:
            if image.width * image.height > MAX_PHOTO_PIXELS:  # read from the header, before unpacking
                raise ValidationError("This photo has too many pixels.")
            picture = ImageOps.exif_transpose(image).convert("RGB")  # turn it the right way up first
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError) as error:
        raise ValidationError(NOT_A_PHOTO) from error
    picture.thumbnail((PHOTO_SIDE, PHOTO_SIDE))
    picture.info.clear()  # comments and colour profiles would be copied from here
    file = BytesIO()
    picture.save(file, "JPEG", quality=85)
    return file.getvalue()


def new_photo_name():
    return f"{uuid.uuid4().hex}.jpg"


def photo_path(name):
    return Path(settings.PHOTO_DIR) / name


def save_photo(name, content):
    path = photo_path(name)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
