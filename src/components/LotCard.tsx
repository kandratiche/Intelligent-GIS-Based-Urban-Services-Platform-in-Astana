import type { Lot } from '../api';
import { t } from '../i18n';
import { ageText, clock } from '../parking';
import { Card } from './Card';
import { DayChart } from './DayChart';
import { Facts } from './Facts';
import { FlipNumber } from './FlipNumber';
import { StatusTag } from './StatusTag';

interface Props {
  lot: Lot;
  open: boolean;
  entrance: number | null;
  scrollTo: ScrollLogicalPosition;
  onToggle: () => void;
  onHover: (over: boolean) => void;
}

export function LotCard({ lot, ...card }: Props) {
  const time = lot.observed_at && clock(lot.observed_at);
  const head = (
    <>
      <span>
        <strong>{lot.name}</strong>
        <span className="caption">
          {time ? t('lot.updated', { time, age: ageText(lot.age_minutes ?? 0) }) : t('lot.noReading')}
        </span>
      </span>
      <StatusTag lot={lot} />
    </>
  );
  return (
    <Card head={head} {...card}>
      {lot.free === null ? (
        <div className="no-data">
          <b>?</b>
          <p className="caption">{time ? t('lot.unknown', { time }) : t('lot.neverRead')}</p>
        </div>
      ) : (
        <p className="big">
          <FlipNumber value={lot.free} />
          <span className="muted">{t('lot.freeOf', { capacity: lot.capacity })}</span>
        </p>
      )}
      {time && (
        <Facts
          items={[
            [t('lot.lastReading'), time],
            [t('lot.source'), t(lot.source === 'demo' ? 'lot.sourceDemo' : 'lot.sourceCamera')],
            [t('lot.counted'), t('lot.automatic')],
          ]}
        />
      )}
      <DayChart lot={lot} />
    </Card>
  );
}
