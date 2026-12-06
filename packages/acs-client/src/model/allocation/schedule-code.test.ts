import { describe, expect, it } from 'vitest';

import { normalizeScheduleCode, splitScheduleCode } from './schedule-code';

// GOLDEN-LOCK: schedule-code normalize/split is the WIRE canonical key; it must
// stay byte-identical with the server's canonical key. Vectors captured from the
// current acs-client/core output before the restructure.

describe('normalizeScheduleCode (golden)', () => {
  it('sorts colon-joined segments alphabetically', () => {
    expect(normalizeScheduleCode('b:a')).toBe('a:b');
    expect(normalizeScheduleCode(' c : a : b ')).toBe('a:b:c');
  });

  it('returns a single segment unchanged', () => {
    expect(normalizeScheduleCode('seed')).toBe('seed');
  });

  it('returns empty string for blank input', () => {
    expect(normalizeScheduleCode('  ')).toBe('');
    expect(normalizeScheduleCode('')).toBe('');
  });

  it('drops empty segments', () => {
    expect(normalizeScheduleCode('a::b:')).toBe('a:b');
  });
});

describe('splitScheduleCode (golden)', () => {
  it('splits in stored order without sorting', () => {
    expect(splitScheduleCode('a:b:c')).toEqual(['a', 'b', 'c']);
    expect(splitScheduleCode('b:a')).toEqual(['b', 'a']);
  });

  it('trims and drops empties', () => {
    expect(splitScheduleCode(' a :: b ')).toEqual(['a', 'b']);
  });
});
