from django.utils import timezone


def local_time(moment):
    """The time of Astana, "2027-01-15T12:05:00+05:00"."""
    return timezone.localtime(moment).isoformat(timespec="seconds")
