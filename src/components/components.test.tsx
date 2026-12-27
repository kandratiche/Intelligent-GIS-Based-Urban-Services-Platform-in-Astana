import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import type { Hazard, Lot, OwnReport } from '../api';
import { NO_FILTER } from '../hazards';
import { LotDetail } from './Detail';
import { HazardList } from './HazardList';
import { ParkingList } from './ParkingList';
import { StatusTag } from './StatusTag';

const lot: Lot = {
  id: 1, name: 'Khan Shatyr lot', lat: 51, lng: 71, capacity: 51, free: 21, status: 'free',
  source: 'demo', observed_at: '2027-01-15T12:05:00+05:00', age_minutes: 1,
};
const silent: Lot = { ...lot, id: 2, name: 'Station Square lot', free: null, status: 'outdated', age_minutes: 14 };

// React puts <!-- --> between pieces of text. It is not visible.
const html = (element: JSX.Element) => renderToString(element).replaceAll('<!-- -->', '');
const list = (props: Partial<Parameters<typeof ParkingList>[0]>) =>
  html(
    <ParkingList
      lots={[lot, silent]} failed={false} filter="all" chosenId={null} scrollTo="nearest"
      onRetry={async () => undefined} onShowAll={() => undefined} onToggle={() => undefined} onHover={() => undefined}
      {...props}
    />,
  );

test('AT-02: the status is a word and a number', () => {
  expect(html(<StatusTag lot={lot} />)).toContain('Free <b>21</b>');
});

test('AT-04: an outdated lot shows words, a question mark and the time, but no number', () => {
  const page = list({ lots: [silent], chosenId: 2 });
  expect(page).toContain('? Data outdated');
  expect(page).toContain('12:05, 14 min ago');
  expect(page).toContain('The number of free places is not known');
  expect(page).not.toContain('places are free');
});

test('AT-02 and NFR-08: an open card shows capacity, source, time and the word Automatic', () => {
  const page = list({ chosenId: 1 });
  for (const text of ['of 51 places are free', 'Recording', '12:05', 'Automatic']) expect(page).toContain(text);
});

test('demo data say where they come from', () => {
  expect(html(<LotDetail lot={lot} onClose={() => undefined} />)).toContain('A recording of a car park in Italy');
});

test('loading, error and empty states', () => {
  expect(list({ lots: null })).toContain('skeleton');
  expect(list({ lots: null, failed: true })).toContain('The data did not load');
  expect(list({ filter: 'full' })).toContain('No parking lot has the status Full');
  expect(list({ lots: [] })).toContain('Parking lots appear here');
});

const hazard: Hazard = {
  id: 7, category: 'flood', severity: 'high', text: 'Water in the underpass', lat: 51, lng: 71, has_photo: true, created_at: '2027-01-15T14:02:00+05:00',
};
const poll = <T,>(data: T | null, failed = false) => ({ data, at: 0, failed, reload: async () => undefined });
const hazardList = (props: Partial<Parameters<typeof HazardList>[0]>) =>
  html(
    <HazardList
      hazards={poll([hazard])} reports={poll<OwnReport[]>([])} mine={false} filter={NO_FILTER} chosenId={null} scrollTo="nearest"
      onReport={() => undefined} onShowAll={() => undefined} onToggle={() => undefined} onHover={() => undefined}
      {...props}
    />,
  );

test('FR-11: a hazard card shows text, category, time, severity and the photo', () => {
  const page = hazardList({ chosenId: 7 });
  for (const text of ['Water in the underpass', 'Flood, 15 Jan, 14:02', 'High', '/api/hazards/7/photo']) expect(page).toContain(text);
});

test('AT-10: an own report shows its status and the reason of the decision', () => {
  const report: OwnReport = { ...hazard, status: 'rejected', decision: 'withdraw', reason: 'The water is gone' };
  const page = hazardList({ mine: true, reports: poll([report]), chosenId: 7 });
  for (const text of ['Withdrawn', 'An administrator took it off', 'The water is gone']) expect(page).toContain(text);
});

test('hazards have loading, error and empty states', () => {
  expect(hazardList({ hazards: poll<Hazard[]>(null) })).toContain('skeleton');
  expect(hazardList({ hazards: poll<Hazard[]>(null, true) })).toContain('The data did not load');
  expect(hazardList({ hazards: poll<Hazard[]>([]) })).toContain('There are no approved reports now');
  expect(hazardList({ filter: { category: 'ice', severity: 'all' } })).toContain('Nothing matches these filters');
  expect(hazardList({ mine: true })).toContain('You have not sent a report yet');
});

test('text of a report cannot add HTML to the page', () => {
  const page = hazardList({ hazards: poll([{ ...hazard, text: '<img src=x onerror=alert(1)>' }]) });
  expect(page).not.toContain('<img src=x');
});
