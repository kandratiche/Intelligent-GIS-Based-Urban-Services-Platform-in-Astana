// Pure functions about parking lots. No React here, so they are easy to test.
import type { History, Lot, LotList, LotStatus, Reading } from './api';
import { t } from './i18n';

export type StatusFilter = LotStatus | 'all';

/**
 * The lots as they are `minutes` after the answer of the server.
 * If the connection is lost, old numbers must not stay on the map as current (FR-04).
 */
export function ageLots(list: LotList, minutes: number): Lot[] {
  return list.lots.map((lot) => {
    if (lot.age_minutes === null) return lot;
    const age_minutes = lot.age_minutes + minutes;
    if (age_minutes <= list.outdated_after_minutes) return { ...lot, age_minutes };
    return { ...lot, age_minutes, free: null, status: 'outdated' };
  });
}

/** Lots with the chosen status, the most free places first and unknown ones last. */
export function visibleLots(lots: Lot[], filter: StatusFilter): Lot[] {
  return lots
    .filter((lot) => filter === 'all' || lot.status === filter)
    .sort((a, b) => (b.free ?? -1) - (a.free ?? -1) || a.name.localeCompare(b.name));
}

/** "2027-01-15T12:05:00+05:00" -> "12:05". The server already gives the time of Astana. */
export const clock = (moment: string) => moment.slice(11, 16);

export function ageText(minutes: number): string {
  if (minutes < 1) return t('lot.ageNow');
  if (minutes < 60) return t('lot.ageMinutes', { count: minutes });
  return t('lot.ageHours', { count: Math.floor(minutes / 60) });
}

export function summaryText(lots: Lot[]): string {
  if (!lots.length) return t('summary.none');
  const open = lots.filter((lot) => lot.free).length;
  const silent = lots.filter((lot) => lot.status === 'outdated').length;
  const text = t('summary.lots', { open, total: lots.length });
  return silent ? `${text}, ${t('summary.silent', { count: silent })}` : text;
}

// ---- Day chart ----

export interface Point {
  time: string;
  free: number;
  x: number; // share of the day, 0 is midnight
}
const DAY_MS = 24 * 60 * 60 * 1000;

export function chartPoints(history: History): Point[] {
  const start = Date.parse(history.day_start);
  return history.readings.map((reading: Reading) => ({
    time: clock(reading.observed_at),
    free: reading.free,
    x: (Date.parse(reading.observed_at) - start) / DAY_MS,
  }));
}

/** Split the readings where the camera was silent for too long. The chart hatches these gaps. */
export function splitByGaps(points: Point[], maxGapMinutes: number): Point[][] {
  const parts: Point[][] = [];
  for (const point of points) {
    const part = parts.at(-1);
    const last = part?.at(-1);
    if (part && last && (point.x - last.x) * 24 * 60 <= maxGapMinutes) part.push(point);
    else parts.push([point]);
  }
  return parts;
}

export const nearestPoint = (points: Point[], x: number): Point =>
  points.reduce((best, point) => (Math.abs(point.x - x) < Math.abs(best.x - x) ? point : best));
