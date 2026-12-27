import L from 'leaflet';
import { useEffect, type ReactNode } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { t } from '../i18n';

export type Place = [lat: number, lng: number];
const ASTANA: Place = [51.13, 71.45];
const TILES = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const HERE = L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [28, 28] });

interface Props {
  here: Place | null;
  mapRef: (map: L.Map | null) => void;
  /** Set while the citizen chooses the place of a report. */
  onPick: ((place: Place) => void) | null;
  children: ReactNode;
}

export function CityMap({ here, mapRef, onPick, children }: Props) {
  return (
    <MapContainer ref={mapRef} className="map" center={ASTANA} zoom={12} zoomControl={false}>
      <BaseMap />
      {onPick && <PickPlace onPick={onPick} />}
      {children}
      {here && <Marker position={here} icon={HERE} title={t('map.here')} />}
    </MapContainer>
  );
}

/** The tiles and their authors, without the name of the library in the corner. */
export function BaseMap() {
  const map = useMap();
  useEffect(() => {
    map.attributionControl.setPrefix(false);
  }, [map]);
  return <TileLayer url={TILES} attribution={ATTRIBUTION} maxZoom={19} />;
}

function PickPlace({ onPick }: { onPick: (place: Place) => void }) {
  const map = useMapEvents({ click: ({ latlng }) => onPick([latlng.lat, latlng.lng]) });
  useEffect(() => {
    const box = map.getContainer();
    box.classList.add('placing');
    return () => box.classList.remove('placing');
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

/** The place in the middle of the free part of the map. */
export function middleOf(map: L.Map, covered: Covered): Place {
  const { x, y } = map.getSize();
  const { lat, lng } = map.containerPointToLatLng([
    (covered.left + x - covered.right) / 2,
    (covered.top + y - covered.bottom) / 2,
  ]);
  return [lat, lng];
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
