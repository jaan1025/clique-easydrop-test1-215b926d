import { describe, expect, it } from 'vitest';

import { formatDate } from './format-date';

// The hook under test renders in the VIEWER-LOCAL zone (dayjs parity), so the
// oracle builds expectations from local `Date` getters — deterministic in any
// test-runner timezone.
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const pad = (n: number) => String(n).padStart(2, '0');

const TS = 1_782_743_397_000; // 2026-06-29T20:29:57.000Z

describe('formatDate (dayjs-grammar subset over date-fns)', () => {
  it("renders the call-site format 'MMMM DD' (month name + padded day, local zone)", () => {
    const d = new Date(TS);
    expect(formatDate(TS, { formatter: 'MMMM DD' })).toBe(
      `${MONTHS[d.getMonth()]} ${pad(d.getDate())}`,
    );
  });

  it("defaults to 'MM/DD/YY HH:mm'", () => {
    const d = new Date(TS);
    expect(formatDate(TS)).toBe(
      `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${String(
        d.getFullYear(),
      ).slice(-2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    );
  });

  it('supports the full documented token set', () => {
    const d = new Date(TS);
    expect(formatDate(TS, { formatter: 'YYYY-MM-DD HH:mm:ss' })).toBe(
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
        `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    );
    expect(formatDate(TS, { formatter: 'M/D H:m:s' })).toBe(
      `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${d.getMinutes()}:${d.getSeconds()}`,
    );
    expect(formatDate(TS, { formatter: 'HH A' })).toBe(
      `${pad(d.getHours())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`,
    );
  });

  it('throws on tokens outside the supported dayjs subset (fail loud, never a wrong date)', () => {
    expect(() => formatDate(TS, { formatter: 'MMMM Do' })).toThrow(
      /unsupported/,
    );
    expect(() => formatDate(TS, { formatter: 'a' })).toThrow(/unsupported/);
    expect(() => formatDate(TS, { formatter: 'Q' })).toThrow(/unsupported/);
  });
});
