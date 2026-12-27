import { useEffect, useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fetchHistory, type History, type Lot } from '../api';
import { t } from '../i18n';
import { chartPoints, nearestPoint, splitByGaps, type Point } from '../parking';

const WIDTH = 336;
const HEIGHT = 88;
const HOURS = ['00:00', '06:00', '12:00', '18:00', '24:00'];

/** Every stored reading of today. The hours without readings are hatched. */
export function DayChart({ lot }: { lot: Lot }) {
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<Point | null>(null);
  const hatch = useId();

  // A new reading changes observed_at, and the chart asks for the day again.
  useEffect(() => {
    const request = new AbortController();
    fetchHistory(lot.id, request.signal)
      .then((answer) => {
        setHistory(answer);
        setFailed(false);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, [lot.id, lot.observed_at]);

  const points = useMemo(() => (history ? chartPoints(history) : []), [history]);
  if (!history || !points.length)
    return (
      <figure className="chart">
        <header>
          <span>{t('chart.title')}</span>
          <span className="muted">{failed ? t('chart.error') : history ? t('chart.empty') : ''}</span>
        </header>
        {!history && !failed && <div className="skeleton" />}
      </figure>
    );

  const x = (point: Point) => point.x * WIDTH;
  const y = (free: number) => HEIGHT - 2 - (free / lot.capacity) * (HEIGHT - 8);
  const parts = splitByGaps(points, history.outdated_after_minutes);
  const last = points[points.length - 1];
  const shown = chosen ?? last;
  const limit = y((lot.capacity * history.free_from_percent) / 100);
  const line = (part: Point[]) =>
    `M${x(part[0])} ${y(part[0].free)}` + part.map((p) => `H${x(p).toFixed(1)}V${y(p.free).toFixed(1)}`).join('');

  // The hatched gaps: before the first reading, between the parts and after the last reading.
  const gaps = [0, ...parts.map((part) => x(part[part.length - 1]) + 2)].map((from, i) => ({
    from,
    to: i < parts.length ? x(parts[i][0]) - 2 : WIDTH,
  }));

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setChosen(nearestPoint(points, (event.clientX - box.left) / box.width));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = points.findIndex((p) => p.x === shown.x) + step;
    setChosen(points[Math.min(points.length - 1, Math.max(0, index))]);
  };
  const values = points.map((p) => p.free);
  return (
    <figure className="chart">
      <header>
        <span>{t('chart.title')}</span>
        <span className="muted">{t('chart.reading', { time: shown.time, free: shown.free })}</span>
      </header>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        tabIndex={0}
        role="img"
        aria-label={t('chart.label', {
          from: points[0].time,
          to: last.time,
          min: Math.min(...values),
          max: Math.max(...values),
          capacity: lot.capacity,
        })}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setChosen(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setChosen(null)}
      >
        <defs>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0V6" stroke="#B9B4AA" strokeWidth="1.5" />
          </pattern>
        </defs>
        {gaps.map(
          (gap) =>
            gap.to - gap.from > 1 && (
              <rect key={gap.from} x={gap.from} width={gap.to - gap.from} height={HEIGHT} rx="4" fill={`url(#${hatch})`} />
            ),
        )}
        {parts.map((part) => (
          <g key={part[0].time}>
            <path d={`${line(part)}V${HEIGHT}H${x(part[0])}Z`} fill="var(--ink)" opacity="0.08" />
            <path d={`M${x(part[0])} ${limit}H${x(part[part.length - 1])}`} stroke="var(--muted)" strokeDasharray="2 4" />
            <path d={line(part)} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
          </g>
        ))}
        {chosen && <path d={`M${x(chosen)} 0V${HEIGHT}`} stroke="var(--ink)" />}
        <circle cx={x(shown)} cy={y(shown.free)} r="5" fill="var(--accent)" stroke="var(--ink)" strokeWidth="2" />
      </svg>
      <div className="hours caption muted" aria-hidden="true">
        {HOURS.map((hour) => (
          <span key={hour}>{hour}</span>
        ))}
      </div>
      <figcaption className="caption muted">{t('chart.legend', { percent: history.free_from_percent })}</figcaption>
    </figure>
  );
}
