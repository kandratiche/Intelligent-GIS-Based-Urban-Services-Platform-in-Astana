import L from 'leaflet';
import { useEffect, type ReactNode } from 'react';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import { t } from '../i18n';

export type Place = [lat: number, lng: number];
const ASTANA: Place = [51.13, 71.45];
const TILES = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const HERE = L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [28, 28] });

interface Props {
  here: Place | null;
  mapRef: (map: L.Map | null) => void;
  children: ReactNode;
}

export function CityMap({ here, mapRef, children }: Props) {
  return (
    <MapContainer ref={mapRef} className="map" center={ASTANA} zoom={12} zoomControl={false}>
      <TileLayer url={TILES} attribution={ATTRIBUTION} maxZoom={19} />
      <PlainAttribution />
      {children}
      {here && <Marker position={here} icon={HERE} title={t('map.here')} />}
    </MapContainer>
  );
}

/** Leaves only the authors of the map in the corner, without the name of the library. */
function PlainAttribution() {
  const map = useMap();
  useEffect(() => {
    map.attributionControl.setPrefix(false);
  }, [map]);
  return null;
}

/** The parts of the map that are covered by panels, in pixels. */
export interface Covered {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Bring a place to the middle of the free part of the map. */
export function moveTo(map: L.Map, place: Place, covered: Covered, calm: boolean) {
  const zoom = map.getZoom();
  const shift: L.PointTuple = [(covered.right - covered.left) / 2, (covered.bottom - covered.top) / 2];
  const center = map.unproject(map.project(place, zoom).add(shift), zoom);
  map.setView(center, zoom, { animate: !calm, duration: 0.5 });
}

export function showAll(map: L.Map, places: Place[], covered: Covered, animate: boolean) {
  if (!places.length) return;
  map.fitBounds(L.latLngBounds(places), {
    paddingTopLeft: [covered.left + 40, covered.top + 40],
    paddingBottomRight: [covered.right + 40, covered.bottom + 40],
    maxZoom: 14,
    animate,
  });
}
