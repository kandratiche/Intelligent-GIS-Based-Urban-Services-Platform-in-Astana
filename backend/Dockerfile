# One image for the API and the worker. Build it from the root of the repository.
FROM python:3.12-slim-bookworm

# GeoDjango needs these system libraries.
RUN apt-get update && apt-get install -y --no-install-recommends binutils gdal-bin libproj-dev

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/app/backend:/app/poc/parking-occupancy
ENV TORCH_HOME=/app/torch
WORKDIR /app/backend
COPY backend/requirements.txt .
COPY poc/parking-occupancy/requirements.txt poc-requirements.txt
RUN pip install --no-cache-dir -r requirements.txt -r poc-requirements.txt

COPY backend /app/backend
COPY poc/parking-occupancy/occupancy /app/poc/parking-occupancy/occupancy
COPY poc/parking-occupancy/models /app/poc/parking-occupancy/models
COPY poc/parking-occupancy/results /app/poc/parking-occupancy/results
# The network weights go into the image, so counting works without the internet.
RUN python -c "from occupancy.features import load_network; load_network()"
# The backend tests run the smoke test from here.
COPY database /app/database

# Two folders that the program writes to: the recorded frames, see README, and the photos of reports.
RUN useradd --create-home app \
    && mkdir -p /app/poc/parking-occupancy/data /app/photos \
    && chown app /app/poc/parking-occupancy/data /app/photos
USER app
CMD ["gunicorn", "config.wsgi", "--bind", "0.0.0.0:8000", "--workers", "2"]
