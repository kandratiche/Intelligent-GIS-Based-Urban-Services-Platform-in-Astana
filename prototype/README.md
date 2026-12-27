# Prototype assets

## Current UX reference

`Astana-City-Map-UX-prototype.pdf` is the six-page UX prototype supplied for this iteration. Its pages cover:

1. City map with hazard overlays, wind alert, parking markers and selected parking summary.
2. Parking list, occupancy states, camera freshness and occupancy history.
3. Hazard list with categories, severity and source/time metadata.
4. Citizen hazard-report form with category, location pin, description, optional photo and moderation notice.
5. Bottom navigation state.
6. Administrator moderation for hazard reports and events.

Rendered page images are under `pdf-pages/`. The interactive React implementation is under `../src/`.

## Earlier low-fidelity wireframes

The original five SVG wireframes and PNG exports are retained in `src/` and `png/`. They reflect an earlier broader planning scope and should not override the supplied six-page UX PDF for this iteration.

## Mockup of the new interface, stage 1

`design/index.html` is the map, `design/admin.html` is the administrator screen. Open them through a local web server, because the map tiles need one. `design/index.html?controls` adds buttons that show loading, an error and a camera that stopped.

- There is no server behind the mockup. Requests wait 0.7 seconds and fail only when the browser is offline.
- The parking numbers are what our model counted on CNRPark recordings from Italy. Reports, events and the wind alert repeat the sample data of October.
- `design/tokens.css` holds every colour, size and time.
- Third-party files: Leaflet, Motion and the Onest font with their licences next to them, icons from lucide (ISC).
- `screens/` has pictures of the approved screens. The app in `src/` follows them. Events, weather and the switch for layers exist only in the mockup so far. Signing in was not in the mockup, it follows the same rules.
