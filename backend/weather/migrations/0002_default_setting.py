from django.db import migrations

# The row takes every value from the database defaults.
CREATE = "INSERT INTO weather_setting (id) VALUES (1)"


class Migration(migrations.Migration):
    dependencies = [("weather", "0001_initial")]
    operations = [migrations.RunSQL(CREATE, "DELETE FROM weather_setting WHERE id = 1")]
