import L from 'leaflet';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Marker } from 'react-leaflet';

interface Props {
  at: [lat: number, lng: number];
  label: string;
  /** A higher marker lies over the lower ones. */
  level: number;
  children: ReactNode;
  onChoose?: () => void;
}

/** Leaflet owns the place of the marker, React draws what is inside it. */
export function MapMarker({ at, label, level, children, onChoose }: Props) {
  const marker = useRef<L.Marker>(null);
  const [box] = useState(() => document.createElement('div'));
  const icon = useMemo(() => L.divIcon({ className: 'marker-box', html: box, iconSize: [44, 44] }), [box]);

  useEffect(() => {
    marker.current?.getElement()?.setAttribute('aria-label', label);
  }, [label]);

  return (
    <>
      <Marker
        ref={marker}
        position={at}
        icon={icon}
        zIndexOffset={level}
        riseOnHover
        eventHandlers={{
          click: () => onChoose?.(),
          keypress: (event) => {
            if (event.originalEvent.key === 'Enter') onChoose?.();
          },
        }}
      />
      {createPortal(children, box)}
    </>
  );
}
