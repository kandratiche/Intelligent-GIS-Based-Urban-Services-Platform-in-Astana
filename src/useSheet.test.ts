import { expect, test } from 'vitest';
import { landing, sheetOffsets } from './useSheet';

const offsets = sheetOffsets(644, 780); // a phone of 360 x 780

test('the sheet has three positions', () => {
  expect(offsets).toEqual({ full: 0, half: 318, peek: 564 });
});

test('a slow release goes to the nearest position', () => {
  expect(landing(290, 0, offsets)).toBe('half');
  expect(landing(120, 0, offsets)).toBe('full');
});

test('a throw carries the sheet further than the finger', () => {
  expect(landing(300, 1800, offsets)).toBe('peek');
  expect(landing(300, -1800, offsets)).toBe('full');
});
