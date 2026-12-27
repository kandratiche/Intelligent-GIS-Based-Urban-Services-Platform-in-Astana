// Pure functions about hazard reports. No React here, so they are easy to test.
import type { Category, Hazard, OwnReport, Severity } from './api';
import { t, type TextKey } from './i18n';
import { clock } from './parking';

export const CATEGORIES: Category[] = ['flood', 'ice', 'air_quality', 'construction', 'road_damage'];
export const SEVERITIES: Severity[] = ['high', 'medium', 'low'];

export const categoryName = (category: Category) => t(`category.${category}`);
export const severityName = (severity: Severity) => t(`severity.${severity}`);

export interface HazardFilter {
  category: Category | 'all';
  severity: Severity | 'all';
}
export const NO_FILTER: HazardFilter = { category: 'all', severity: 'all' };

export function visibleHazards<T extends Hazard>(hazards: T[], filter: HazardFilter): T[] {
  return hazards.filter(
    (hazard) =>
      (filter.category === 'all' || hazard.category === filter.category) &&
      (filter.severity === 'all' || hazard.severity === filter.severity),
  );
}

/** "Withdrawn" is a rejected report that was public before. */
export function statusKey(report: OwnReport): TextKey {
  return report.decision === 'withdraw' ? 'report.withdrawn' : `report.${report.status}`;
}

const DAY = new Intl.DateTimeFormat(t('date.locale'), { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "2027-01-15T12:05:00+05:00" -> "15 Jan, 12:05". The server already gives the time of Astana. */
export function dayAndTime(moment: string): string {
  return `${DAY.format(Date.parse(`${moment.slice(0, 10)}T00:00Z`))}, ${clock(moment)}`;
}

/** What is wrong with a report before it is sent. The server checks everything again. */
export interface ReportDraft {
  category: Category;
  place: [lat: number, lng: number] | null;
  text: string;
  photo: File | null;
}
export const EMPTY_DRAFT: ReportDraft = { category: 'ice', place: null, text: '', photo: null };

export function draftErrors(draft: ReportDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.place) errors.location = t('form.noPlace');
  if (!draft.text.trim()) errors.text = t('form.noText');
  return errors;
}

const MAX_PHOTO_MB = 5; // the limit of the server is in backend/core/limits.py
export function photoError(photo: File): string | null {
  if (!['image/jpeg', 'image/png'].includes(photo.type)) return t('form.wrongPhoto');
  return photo.size > MAX_PHOTO_MB * 1024 ** 2 ? t('form.largePhoto', { size: MAX_PHOTO_MB }) : null;
}

export function reportForm(draft: ReportDraft): FormData {
  const form = new FormData();
  form.set('category', draft.category);
  form.set('text', draft.text.trim());
  if (draft.place) form.set('location', draft.place.join(','));
  if (draft.photo) form.set('photo', draft.photo);
  return form;
}
