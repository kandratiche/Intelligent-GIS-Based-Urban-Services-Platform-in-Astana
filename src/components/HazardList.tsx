import { ArrowRight } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Category, Hazard, OwnReport, Severity } from '../api';
import { CATEGORIES, categoryName, SEVERITIES, severityName, visibleHazards, type HazardFilter } from '../hazards';
import { t } from '../i18n';
import type { Poll } from '../usePoll';
import { HazardCard, OwnReportCard } from './HazardCard';
import { EmptyState, LoadError, Skeletons } from './States';

interface FilterProps {
  filter: HazardFilter;
  mine: boolean;
  onFilter: (filter: HazardFilter) => void;
  onMine: () => void;
}

export function HazardFilters({ filter, mine, onFilter, onMine }: FilterProps) {
  return (
    <div className="filters">
      <select
        className="chip"
        aria-label={t('hazard.category')}
        value={filter.category}
        onChange={(event) => onFilter({ ...filter, category: event.target.value as Category | 'all' })}
      >
        <option value="all">{t('hazard.anyCategory')}</option>
        {CATEGORIES.map((id) => <option key={id} value={id}>{categoryName(id)}</option>)}
      </select>
      <select
        className="chip"
        aria-label={t('hazard.severity')}
        value={filter.severity}
        onChange={(event) => onFilter({ ...filter, severity: event.target.value as Severity | 'all' })}
      >
        <option value="all">{t('hazard.anySeverity')}</option>
        {SEVERITIES.map((id) => <option key={id} value={id}>{severityName(id)}</option>)}
      </select>
      <button type="button" className="chip" aria-pressed={mine} onClick={onMine}>{t('nav.myReports')}</button>
    </div>
  );
}

interface ListProps {
  hazards: Poll<Hazard[]>;
  reports: Poll<OwnReport[]>;
  mine: boolean;
  filter: HazardFilter;
  chosenId: number | null;
  scrollTo: ScrollLogicalPosition;
  onReport: () => void;
  onShowAll: () => void;
  onToggle: (hazard: Hazard) => void;
  onHover: (hazardId: number | null) => void;
}

/** Approved hazards of the city, or the own reports of the citizen. */
export function HazardList(props: ListProps) {
  const { hazards, reports, mine, filter } = props;
  const poll = mine ? reports : hazards;
  const loaded = poll.data !== null;
  const [firstList, setFirstList] = useState(true); // the cards come in one after another only once
  useEffect(() => {
    if (loaded) setFirstList(false);
  }, [loaded]);

  if (!loaded) return poll.failed ? <LoadError onRetry={poll.reload} /> : <Skeletons />;

  const cardProps = (hazard: Hazard, index: number) => ({
    open: hazard.id === props.chosenId,
    entrance: firstList ? index : null,
    scrollTo: props.scrollTo,
    onToggle: () => props.onToggle(hazard),
    onHover: (over: boolean) => props.onHover(over ? hazard.id : null),
  });
  const cards: ReactNode[] = mine
    ? visibleHazards(reports.data!, filter).map((report, i) => <OwnReportCard key={report.id} report={report} {...cardProps(report, i)} />)
    : visibleHazards(hazards.data!, filter).map((hazard, i) => <HazardCard key={hazard.id} hazard={hazard} {...cardProps(hazard, i)} />);
  return (
    <>
      <button type="button" className="btn accent wide" onClick={props.onReport}>
        {t('form.open')}
        <ArrowRight className="icon arrow" size={18} strokeWidth={1.75} />
      </button>
      {cards.length ? cards : <Empty {...props} total={poll.data!.length} />}
    </>
  );
}

function Empty({ mine, total, onShowAll }: ListProps & { total: number }) {
  // There are records, so the filters hide them.
  if (total > 0) return <EmptyState title={t('hazard.emptyTitle')} text={t('hazard.emptyFilter')} button={t('list.showAll')} onClick={onShowAll} />;
  return mine ? (
    <EmptyState title={t('report.emptyTitle')} text={t('report.emptyText')} />
  ) : (
    <EmptyState title={t('hazard.emptyTitle')} text={t('hazard.emptyText')} />
  );
}
