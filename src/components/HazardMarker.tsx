import { MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import type { Hazard } from '../api';
import { categoryName, severityName } from '../hazards';
import { t } from '../i18n';
import { SPRING } from '../motion';
import { CategoryIcon } from './HazardCard';
import { MapMarker } from './MapMarker';

interface Props {
  hazard: Hazard;
  chosen: boolean;
  near: boolean;
  onChoose: () => void;
}

/** A square, so it differs from the round parking lots without colour. */
export function HazardMarker({ hazard, chosen, near, onChoose }: Props) {
  const label = t('hazard.marker', { category: categoryName(hazard.category), severity: severityName(hazard.severity), text: hazard.text });
  return (
    <MapMarker at={[hazard.lat, hazard.lng]} label={label} level={chosen ? 2000 : 0} onChoose={onChoose}>
      <div className={`marker hazard ${hazard.severity} ${chosen ? 'chosen' : ''} ${near ? 'near' : ''}`}>
        <CategoryIcon category={hazard.category} />
      </div>
    </MapMarker>
  );
}

/** The own report before the decision. Only its author gets it from the API. */
export function PendingMarker({ hazard, chosen, near, onChoose, isNew }: Props & { isNew: boolean }) {
  const label = t('hazard.markerPending', { category: categoryName(hazard.category), text: hazard.text });
  return (
    <MapMarker at={[hazard.lat, hazard.lng]} label={label} level={chosen ? 2000 : 1000} onChoose={onChoose}>
      <motion.div initial={isNew ? { y: -48, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={SPRING}>
        <div className={`marker mine ${chosen ? 'chosen' : ''} ${near ? 'near' : ''}`}>
          <CategoryIcon category={hazard.category} />
          <span className="label">{t('report.pending')}</span>
        </div>
      </motion.div>
    </MapMarker>
  );
}

/** The point that the citizen has chosen in the form. */
export function DraftMarker({ at }: { at: [number, number] }) {
  return (
    <MapMarker at={at} label={t('form.place')} level={3000}>
      <div className="marker draft">
        <MapPin className="icon" size={18} strokeWidth={1.75} />
      </div>
    </MapMarker>
  );
}
