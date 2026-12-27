import { useEffect, useState } from 'react';
import type { Lot } from '../api';
import { t, type TextKey } from '../i18n';
import { visibleLots, type StatusFilter } from '../parking';
import { LotCard } from './LotCard';
import { RequestButton } from './RequestButton';

interface Props {
  lots: Lot[] | null;
  failed: boolean;
  filter: StatusFilter;
  chosenId: number | null;
  scrollTo: ScrollLogicalPosition;
  onRetry: () => Promise<void>;
  onShowAll: () => void;
  onToggle: (lot: Lot) => void;
  onHover: (lotId: number | null) => void;
}

/** The cards, or the reason why there are none: loading, an error or an empty list. */
export function ParkingList(props: Props) {
  const { lots, failed, filter, chosenId } = props;
  // The cards come in one after another only once, right after the first loading.
  const [firstList, setFirstList] = useState(true);
  const loaded = lots !== null;
  useEffect(() => {
    if (loaded) setFirstList(false);
  }, [loaded]);

  if (!lots && failed)
    return (
      <div className="state">
        <h2>{t('error.title')}</h2>
        <p>{t('error.text')}</p>
        <RequestButton label={t('error.retry')} busy={t('error.busy')} done={t('error.done')} request={props.onRetry} />
      </div>
    );
  if (!lots) return [1, 2, 3].map((n) => <div key={n} className="skeleton"><i /><i /></div>);

  const visible = visibleLots(lots, filter);
  if (!visible.length)
    return (
      <div className="state">
        <h2>{t('list.emptyTitle')}</h2>
        {lots.length && filter !== 'all' ? (
          <>
            <p>{t('list.emptyText', { status: t(`status.${filter}` as TextKey) })}</p>
            <button type="button" className="btn quiet" onClick={props.onShowAll}>{t('list.showAll')}</button>
          </>
        ) : (
          <p>{t('list.noLots')}</p>
        )}
      </div>
    );
  return visible.map((lot, index) => (
    <LotCard
      key={lot.id}
      lot={lot}
      open={lot.id === chosenId}
      entrance={firstList ? index : null}
      scrollTo={props.scrollTo}
      onToggle={() => props.onToggle(lot)}
      onHover={(over) => props.onHover(over ? lot.id : null)}
    />
  ));
}
