# One image for the API and the worker. Build it from the root of the repository.
FROM python:3.12-slim-bookworm

# GeoDjango needs these system libraries.
RUN apt-get update && apt-get install -y --no-install-recommends binutils gdal-bin libproj-dev

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/app/backend:/app/poc/parking-occupancy
WORKDIR /app/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend /app/backend
COPY poc/parking-occupancy/occupancy /app/poc/parking-occupancy/occupancy
# The backend tests run the smoke test from here.
COPY database /app/database

RUN useradd --create-home app
USER app
CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--workers", "2"]
