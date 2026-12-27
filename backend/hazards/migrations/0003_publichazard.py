import django.contrib.gis.db.models.fields
from django.db import migrations, models


class Migration(migrations.Migration):
    """Django learns about the view of migration 0002. The database does not change."""

    dependencies = [("hazards", "0002_public_hazard")]
    operations = [
        migrations.CreateModel(
            name="PublicHazard",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True, primary_key=True, serialize=False, verbose_name="ID"
                    ),
                ),
                ("category", models.CharField(max_length=20)),
                ("severity", models.CharField(max_length=10)),
                ("text", models.TextField()),
                ("location", django.contrib.gis.db.models.fields.PointField(srid=4326)),
                ("has_photo", models.BooleanField()),
                ("created_at", models.DateTimeField()),
            ],
            options={"db_table": "public_hazard", "managed": False},
        ),
    ]
