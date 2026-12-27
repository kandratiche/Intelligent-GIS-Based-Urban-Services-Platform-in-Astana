import { useEffect, useState } from 'react';
import type { Lot } from '../api';
import { t, type TextKey } from '../i18n';
import { visibleLots, type StatusFilter } from '../parking';
import { LotCard } from './LotCard';
import { EmptyState, LoadError, Skeletons } from './States';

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

  if (!lots) return failed ? <LoadError onRetry={props.onRetry} /> : <Skeletons />;
  if (!lots.length) return <EmptyState title={t('list.emptyTitle')} text={t('list.noLots')} />;

  const visible = visibleLots(lots, filter);
  if (!visible.length)
    return (
      <EmptyState
        title={t('list.emptyTitle')}
        text={t('list.emptyText', { status: t(`status.${filter}` as TextKey) })}
        button={t('list.showAll')}
        onClick={props.onShowAll}
      />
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
