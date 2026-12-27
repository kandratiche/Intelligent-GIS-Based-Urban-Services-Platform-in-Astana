import { X } from 'lucide-react';
import { motion } from 'motion/react';
import type { Lot } from '../api';
import { t } from '../i18n';
import { SPRING } from '../motion';
import { clock } from '../parking';
import { Facts } from './Facts';
import { StatusTag } from './StatusTag';

/** The card over the map with details of the chosen lot. Only on wide screens. */
export function LotDetail({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  return (
    <motion.section
      className="detail"
      aria-label={t('detail.label')}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
    >
      <header>
        <h2>{lot.name}</h2>
        <StatusTag lot={lot} />
        <button type="button" className="icon-btn" aria-label={t('detail.close')} onClick={onClose}>
          <X className="icon" size={18} strokeWidth={1.75} />
        </button>
      </header>
      <Facts
        items={[
          [t('lot.places'), lot.capacity],
          [t('lot.taken'), lot.free === null ? t('lot.notKnown') : lot.capacity - lot.free],
          [t('lot.lastReading'), lot.observed_at ? clock(lot.observed_at) : t('lot.noReading')],
          [t('lot.whatYouSee'), t(lot.source === 'demo' ? 'lot.demoNote' : 'lot.cameraNote')],
        ]}
      />
    </motion.section>
  );
}
