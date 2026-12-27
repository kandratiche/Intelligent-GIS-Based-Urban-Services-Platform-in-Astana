import { describe, expect, test } from 'vitest';
import type { History, Lot, LotStatus } from './api';
import { ageLots, ageText, chartPoints, clock, nearestPoint, splitByGaps, summaryText, visibleLots } from './parking';

function lot(id: number, status: LotStatus, free: number | null, age_minutes: number | null = 1): Lot {
  return {
    id, name: `Lot ${id}`, lat: 51, lng: 71, capacity: 100, free, status, source: 'demo',
    observed_at: '2027-01-15T12:05:00+05:00', age_minutes,
  };
}
const LOTS = [lot(1, 'filling', 12), lot(2, 'outdated', null, 14), lot(3, 'free', 60), lot(4, 'free', 45), lot(5, 'full', 0)];

describe('AT-05: filter by status', () => {
  test.each([
    ['all', [3, 4, 1, 5, 2]],
    ['free', [3, 4]],
    ['filling', [1]],
    ['full', [5]],
    ['outdated', [2]],
  ] as const)('%s gives exactly the matching lots', (filter, ids) => {
    expect(visibleLots(LOTS, filter).map((l) => l.id)).toEqual(ids);
  });

  test('a filter without matches gives an empty list', () => {
    expect(visibleLots([lot(1, 'free', 60)], 'full')).toEqual([]);
  });
});

describe('AT-04: a number gets old in the browser too', () => {
  const list = { outdated_after_minutes: 10, lots: [lot(1, 'free', 60, 4)] };

  test('10 minutes are still current', () => {
    expect(ageLots(list, 6)[0]).toMatchObject({ free: 60, status: 'free', age_minutes: 10 });
  });
  test('after 10 minutes the number disappears', () => {
    expect(ageLots(list, 7)[0]).toMatchObject({ free: null, status: 'outdated', age_minutes: 11 });
  });
  test('a lot without readings stays without a number', () => {
    const empty = { ...lot(1, 'outdated', null, null), observed_at: null };
    expect(ageLots({ ...list, lots: [empty] }, 60)[0]).toEqual(empty);
  });
});

describe('AT-05: the day chart', () => {
  const history: History = {
    day_start: '2027-01-15T00:00:00+05:00',
    free_from_percent: 30,
    outdated_after_minutes: 10,
    readings: [
      { observed_at: '2027-01-15T06:00:00+05:00', free: 40 },
      { observed_at: '2027-01-15T06:05:00+05:00', free: 38 },
      { observed_at: '2027-01-15T12:00:00+05:00', free: 10 },
    ],
  };
  const points = chartPoints(history);

  test('has one point for every stored reading', () => {
    expect(points.map((p) => [p.time, p.free])).toEqual([['06:00', 40], ['06:05', 38], ['12:00', 10]]);
    expect(points[0].x).toBe(0.25);
    expect(points[2].x).toBe(0.5);
  });
  test('is split where the camera was silent', () => {
    expect(splitByGaps(points, 10).map((part) => part.length)).toEqual([2, 1]);
    expect(splitByGaps([], 10)).toEqual([]);
  });
  test('finds the reading under the mouse', () => {
    expect(nearestPoint(points, 0.45).time).toBe('12:00');
  });
});

test('texts', () => {
  expect(clock('2027-01-15T12:05:00+05:00')).toBe('12:05');
  expect([0, 1, 59, 60, 150].map(ageText)).toEqual(['just now', '1 min ago', '59 min ago', '1 h ago', '2 h ago']);
  expect(summaryText(LOTS)).toBe('Free places in 3 of 5 lots, no fresh data from 1');
  expect(summaryText([])).toBe('No parking lots yet');
});
