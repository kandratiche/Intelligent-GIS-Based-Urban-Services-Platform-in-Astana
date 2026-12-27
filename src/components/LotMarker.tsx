import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import type { Lot } from '../api';
import { t } from '../i18n';
import { FlipNumber } from './FlipNumber';
import { MapMarker } from './MapMarker';

interface Props {
  lot: Lot;
  chosen: boolean;
  near: boolean; // the mouse is over the card of this lot
  onChoose: () => void;
}

export function LotMarker({ lot, chosen, near, onChoose }: Props) {
  const label =
    lot.free === null
      ? t('lot.markerOutdated', { name: lot.name })
      : t('lot.marker', { name: lot.name, free: lot.free, capacity: lot.capacity, status: t(`status.${lot.status}`) });
  return (
    <MapMarker at={[lot.lat, lot.lng]} label={label} level={chosen ? 2000 : 500} onChoose={onChoose}>
      <div className={`marker ${lot.status} ${chosen ? 'chosen' : ''} ${near ? 'near' : ''}`}>
        <FlipNumber value={lot.free ?? '?'} />
        <Wave value={lot.free} />
      </div>
    </MapMarker>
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
