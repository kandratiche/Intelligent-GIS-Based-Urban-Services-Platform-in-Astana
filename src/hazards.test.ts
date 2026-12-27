import { describe, expect, test } from 'vitest';
import type { Hazard, OwnReport } from './api';
import { dayAndTime, draftErrors, EMPTY_DRAFT, NO_FILTER, photoError, reportForm, statusKey, visibleHazards } from './hazards';

const hazard = (id: number, part: Partial<Hazard>): Hazard => ({
  id, category: 'ice', severity: 'low', text: 'Ice', lat: 51, lng: 71, has_photo: false, created_at: '2027-01-15T12:05:00+05:00', ...part,
});

describe('AT-11: filters', () => {
  const all = [hazard(1, { severity: 'high' }), hazard(2, { category: 'flood', severity: 'high' }), hazard(3, {})];
  const ids = (filter: Parameters<typeof visibleHazards>[1]) => visibleHazards(all, filter).map(({ id }) => id);
  test('no filter shows everything', () => expect(ids(NO_FILTER)).toEqual([1, 2, 3]));
  test('one filter', () => expect(ids({ category: 'all', severity: 'high' })).toEqual([1, 2]));
  test('both filters together', () => expect(ids({ category: 'ice', severity: 'high' })).toEqual([1]));
  test('nothing fits', () => expect(ids({ category: 'construction', severity: 'all' })).toEqual([]));
});

describe('AT-07: a report before it is sent', () => {
  test('an empty form names both fields', () => expect(Object.keys(draftErrors(EMPTY_DRAFT))).toEqual(['location', 'text']));
  test('spaces are not a description', () => expect(draftErrors({ ...EMPTY_DRAFT, place: [51, 71], text: '  ' })).toHaveProperty('text'));
  test('a complete form has no errors', () => expect(draftErrors({ ...EMPTY_DRAFT, place: [51, 71], text: 'Ice' })).toEqual({}));
  test('the server gets latitude first', () => {
    const form = reportForm({ ...EMPTY_DRAFT, place: [51.1, 71.4], text: ' Ice ' });
    expect(Object.fromEntries(form)).toEqual({ category: 'ice', text: 'Ice', location: '51.1,71.4' });
  });
  test('only JPEG and PNG up to 5 MB', () => {
    const photo = (type: string, size: number) => new File([new Uint8Array(size)], 'photo', { type });
    expect(photoError(photo('image/png', 10))).toBeNull();
    expect(photoError(photo('image/jpeg', 5 * 1024 ** 2))).toBeNull();
    expect(photoError(photo('image/jpeg', 5 * 1024 ** 2 + 1))).toContain('5 MB');
    expect(photoError(photo('image/gif', 10))).toContain('JPEG or PNG');
  });
});

test('AT-10: a withdrawn report has its own word', () => {
  const report = (status: OwnReport['status'], decision: OwnReport['decision']) => statusKey({ ...hazard(1, {}), status, decision, reason: '' });
  expect(report('pending', null)).toBe('report.pending');
  expect(report('approved', 'approve')).toBe('report.approved');
  expect(report('rejected', 'reject')).toBe('report.rejected');
  expect(report('rejected', 'withdraw')).toBe('report.withdrawn');
});

test('the date is the date of Astana on every computer', () => {
  expect(dayAndTime('2027-01-15T00:05:00+05:00')).toBe('15 Jan, 00:05');
});
