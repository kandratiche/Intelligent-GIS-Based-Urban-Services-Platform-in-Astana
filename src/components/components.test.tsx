import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import type { Lot } from '../api';
import { LotDetail } from './LotDetail';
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
