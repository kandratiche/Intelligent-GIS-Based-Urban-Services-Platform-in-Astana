from django.db import migrations

# Visitors read events only from this view (FR-08).
CREATE = """
CREATE VIEW public_event AS
SELECT id, name, place, outdoor, starts_at, ends_at, location
FROM city_event
WHERE status = 'approved'
"""


class Migration(migrations.Migration):
    dependencies = [("events", "0001_initial")]
    operations = [migrations.RunSQL(CREATE, "DROP VIEW public_event")]
