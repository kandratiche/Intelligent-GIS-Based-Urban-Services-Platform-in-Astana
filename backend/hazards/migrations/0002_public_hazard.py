from django.db import migrations

# Visitors read reports only from this view (FR-08). It has no author (NFR-07)
# and no path to the photo, only the fact that a photo exists.
CREATE = """
CREATE VIEW public_hazard AS
SELECT id, category, severity, text, location, photo IS NOT NULL AS has_photo, created_at
FROM hazard_report
WHERE status = 'approved'
"""


class Migration(migrations.Migration):
    dependencies = [("hazards", "0001_initial")]
    operations = [migrations.RunSQL(CREATE, "DROP VIEW public_hazard")]
