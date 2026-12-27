from django.contrib.gis.geos import Point
from rest_framework import serializers


class MapPoint(serializers.Field):
    """ "51.13,71.43" (latitude, longitude) becomes a point. Events use it too."""

    default_error_messages = dict.fromkeys(
        ("required", "null", "invalid"), "Choose a point on the map."
    )

    def to_internal_value(self, value):
        try:
            lat, lng = (float(part) for part in str(value).split(","))
        except ValueError:
            self.fail("invalid")
        if not (-90 <= lat <= 90 and -180 <= lng <= 180):  # false for "nan" as well
            self.fail("invalid")
        return Point(lng, lat, srid=4326)
