import L from 'leaflet';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, Marker } from 'react-leaflet';
import type { DecisionKind, QueueItem, Severity } from '../api';
import { categoryName, dayAndTime, SEVERITIES, severityName } from '../hazards';
import { t } from '../i18n';
import { Card } from './Card';
import { BaseMap } from './CityMap';
import { CategoryIcon, HazardHead, HazardPhoto } from './HazardCard';
import { RequestButton } from './RequestButton';

export interface DecisionForm {
  hazard: number;
  decision: DecisionKind;
  reason?: string;
  severity?: Severity;
}

interface Props {
  item: QueueItem;
  open: boolean;
  onToggle: () => void;
  onDecide: (form: DecisionForm) => Promise<void>;
}

/** One report that waits for a decision. */
export function QueueCard({ item, open, onToggle, onDecide }: Props) {
  const [severity, setSeverity] = useState<Severity>(item.severity);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false); // one decision at a time

  const decide = async (form: DecisionForm) => {
    setBusy(true);
    try {
      await onDecide(form);
    } catch (error) {
      setBusy(false);
      throw error;
    }
  };
  const values = { category: categoryName(item.category), time: dayAndTime(item.created_at) };
  const actions = (
    <div className="actions">
      <RequestButton
        look="quiet"
        disabled={busy}
        label={t('moderation.reject')}
        busy={t('moderation.saving')}
        done={t('moderation.rejected')}
        ariaLabel={t('moderation.rejectLabel', { text: item.text })}
        request={() => decide({ hazard: item.id, decision: 'reject', reason })}
      />
      <RequestButton
        disabled={busy}
        label={t('moderation.approve')}
        busy={t('moderation.saving')}
        done={t('moderation.approved')}
        ariaLabel={t('moderation.approveLabel', { text: item.text })}
        request={() => decide({ hazard: item.id, decision: 'approve', reason, severity })}
      />
    </div>
  );
  return (
    <Card
      className="with-icon"
      open={open}
      onToggle={onToggle}
      actions={actions}
      head={<HazardHead hazard={item} note={t(item.has_photo ? 'moderation.itemNotePhoto' : 'moderation.itemNote', values)} />}
    >
      <div className="review">
        <div>
          <HazardPhoto hazard={item} />
          <fieldset>
            <legend>{t('moderation.severity')}</legend>
            {SEVERITIES.map((id) => (
              <button key={id} type="button" className="chip" aria-pressed={severity === id} onClick={() => setSeverity(id)}>
                {severityName(id)}
              </button>
            ))}
          </fieldset>
          <label>
            {t('moderation.reason')}
            <input type="text" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
        </div>
        <MiniMap item={item} />
      </div>
    </Card>
  );
}

function MiniMap({ item }: { item: QueueItem }) {
  const [box] = useState(() => document.createElement('div'));
  const icon = useMemo(() => L.divIcon({ className: '', html: box, iconSize: [36, 36] }), [box]);
  return (
    <div className="mini-map" role="group" aria-label={t('moderation.place')}>
      <MapContainer center={[item.lat, item.lng]} zoom={14} zoomControl={false} dragging={false} scrollWheelZoom={false} doubleClickZoom={false} touchZoom={false} keyboard={false}>
        <BaseMap />
        <Marker position={[item.lat, item.lng]} icon={icon} interactive={false} keyboard={false} />
      </MapContainer>
      {createPortal(<div className="pin"><CategoryIcon category={item.category} /></div>, box)}
    </div>
  );
}
