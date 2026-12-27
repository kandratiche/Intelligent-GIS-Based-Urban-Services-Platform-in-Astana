import L from 'leaflet';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Marker } from 'react-leaflet';
import type { Lot } from '../api';
import { t } from '../i18n';
import { FlipNumber } from './FlipNumber';

interface Props {
  lot: Lot;
  chosen: boolean;
  near: boolean; // the mouse is over the card of this lot
  onChoose: () => void;
}

/** Leaflet owns the place of the marker, React draws what is inside it. */
export function LotMarker({ lot, chosen, near, onChoose }: Props) {
  const marker = useRef<L.Marker>(null);
  const [box] = useState(() => document.createElement('div'));
  const icon = useMemo(() => L.divIcon({ className: 'marker-box', html: box, iconSize: [44, 44] }), [box]);
  const label =
    lot.free === null
      ? t('lot.markerOutdated', { name: lot.name })
      : t('lot.marker', { name: lot.name, free: lot.free, capacity: lot.capacity, status: t(`status.${lot.status}`) });

  useEffect(() => {
    marker.current?.getElement()?.setAttribute('aria-label', label);
  }, [label]);

  return (
    <>
      <Marker
        ref={marker}
        position={[lot.lat, lot.lng]}
        icon={icon}
        zIndexOffset={chosen ? 1000 : 0}
        riseOnHover
        eventHandlers={{
          click: onChoose,
          keypress: (event) => {
            if (event.originalEvent.key === 'Enter') onChoose();
          },
        }}
      />
      {createPortal(
        <div className={`marker ${lot.status} ${chosen ? 'chosen' : ''} ${near ? 'near' : ''}`}>
          <FlipNumber value={lot.free ?? '?'} />
          <Wave value={lot.free} />
        </div>,
        box,
      )}
    </>
  );
}

/** One ring runs out from the marker when the number has changed. */
function Wave({ value }: { value: number | null }) {
  const [shown, setShown] = useState(value);
  const [waves, setWaves] = useState(0);
  const calm = useReducedMotion();
  if (value !== shown) {
    setShown(value);
    setWaves(waves + 1);
  }
  if (!waves || calm) return null;
  return (
    <motion.i
      key={waves}
      className="wave"
      initial={{ scale: 1, opacity: 0.5 }}
      animate={{ scale: 2, opacity: 0 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
    />
  );
}
