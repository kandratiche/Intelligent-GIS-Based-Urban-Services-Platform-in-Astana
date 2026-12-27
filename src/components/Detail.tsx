import { X } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Hazard, Lot } from '../api';
import { categoryName, dayAndTime } from '../hazards';
import { t } from '../i18n';
import { SPRING } from '../motion';
import { clock } from '../parking';
import { Facts } from './Facts';
import { SeverityTag } from './HazardCard';
import { StatusTag } from './StatusTag';

interface Props {
  title: string;
  tag: ReactNode;
  facts: [string, string | number][];
  onClose: () => void;
}

/** The card over the map with details of the chosen record. Only on wide screens. */
function Detail({ title, tag, facts, onClose }: Props) {
  return (
    <motion.section
      className="detail"
      aria-label={t('detail.label')}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING}
    >
      <header>
        <h2>{title}</h2>
        {tag}
        <button type="button" className="icon-btn" aria-label={t('detail.close')} onClick={onClose}>
          <X className="icon" size={18} strokeWidth={1.75} />
        </button>
      </header>
      <Facts items={facts} />
    </motion.section>
  );
}

export function LotDetail({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  return (
    <Detail
      title={lot.name}
      tag={<StatusTag lot={lot} />}
      facts={[
        [t('lot.places'), lot.capacity],
        [t('lot.taken'), lot.free === null ? t('lot.notKnown') : lot.capacity - lot.free],
        [t('lot.lastReading'), lot.observed_at ? clock(lot.observed_at) : t('lot.noReading')],
        [t('lot.whatYouSee'), t(lot.source === 'demo' ? 'lot.demoNote' : 'lot.cameraNote')],
      ]}
      onClose={onClose}
    />
  );
}

export function HazardDetail({ hazard, onClose }: { hazard: Hazard; onClose: () => void }) {
  return (
    <Detail
      title={categoryName(hazard.category)}
      tag={<SeverityTag severity={hazard.severity} />}
      facts={[
        [t('hazard.reported'), dayAndTime(hazard.created_at)],
        [t('hazard.checked'), t('hazard.byAdministrator')],
        [t('hazard.photo'), t(hazard.has_photo ? 'hazard.photoInCard' : 'hazard.noPhoto')],
        [t('hazard.description'), hazard.text],
      ]}
      onClose={onClose}
    />
  );
}
