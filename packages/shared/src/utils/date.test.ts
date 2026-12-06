import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatLocal,
  formatUtc,
  fromUnixSeconds,
  parseUtcDate,
  toIsoString,
  toUnixSeconds,
  utcOffsetLabel,
} from './date';

// The runner sits in some arbitrary zone (CI / Asia-Shanghai / etc). Every
// UTC-path assertion compares against `Date.UTC(...)`, so it holds regardless of
// the runner zone — a local-parse regression would shift the instant and fail.

const UTC_2026_06_22_1026 = Date.UTC(2026, 5, 22, 10, 26, 0);

describe('fromUnixSeconds — explicit timestamp unit', () => {
  it('does not reinterpret a large seconds value as milliseconds', () => {
    expect(fromUnixSeconds(100_000_000_000n).getTime()).toBe(100_000_000_000_000);
  });

  it('preserves fractional seconds and instants before the epoch', () => {
    expect(fromUnixSeconds(0.123).getTime()).toBe(123);
    expect(fromUnixSeconds(-0.123).getTime()).toBe(-123);
  });
});

describe('parseUtcDate — numeric inputs (seconds-vs-ms rule)', () => {
  it('bigint < 1e11 → unix SECONDS (same heuristic as number)', () => {
    expect(parseUtcDate(1_782_743_397n).getTime()).toBe(1_782_743_397_000);
  });

  it('bigint ≥ 1e11 → milliseconds (same heuristic as number)', () => {
    expect(parseUtcDate(1_782_743_397_000n).getTime()).toBe(1_782_743_397_000);
  });

  it('number < 1e11 → unix SECONDS', () => {
    expect(parseUtcDate(1_782_743_397).getTime()).toBe(1_782_743_397_000);
  });

  it('number ≥ 1e11 → milliseconds', () => {
    expect(parseUtcDate(1_782_743_397_000).getTime()).toBe(1_782_743_397_000);
  });

  it('all-digit string (seconds)', () => {
    expect(parseUtcDate('1782743397').getTime()).toBe(1_782_743_397_000);
  });

  it('all-digit string (ms)', () => {
    expect(parseUtcDate('1782743397000').getTime()).toBe(1_782_743_397_000);
  });
});

describe('parseUtcDate — zoneless strings pin to UTC (the core contract)', () => {
  it('zoneless datetime-local "T" form → UTC, not local', () => {
    expect(parseUtcDate('2026-06-22T10:26').getTime()).toBe(UTC_2026_06_22_1026);
  });

  it('zoneless space-separated form → UTC', () => {
    expect(parseUtcDate('2026-06-22 10:26:00').getTime()).toBe(UTC_2026_06_22_1026);
  });

  it('preserves sub-second precision (zoneless)', () => {
    expect(parseUtcDate('2024-01-01T12:34:56.789').toISOString()).toBe(
      '2024-01-01T12:34:56.789Z',
    );
  });

  it('date-only → UTC midnight', () => {
    expect(parseUtcDate('2026-06-22').getTime()).toBe(Date.UTC(2026, 5, 22));
  });
});

describe('parseUtcDate — explicit zone is respected', () => {
  it('Z-suffixed ISO', () => {
    expect(parseUtcDate('2026-06-22T10:26:00.000Z').getTime()).toBe(UTC_2026_06_22_1026);
  });

  it('+hh:mm offset ISO shifts to the right instant', () => {
    // 10:26 at +08:00 == 02:26 UTC
    expect(parseUtcDate('2026-06-22T10:26:00+08:00').getTime()).toBe(
      Date.UTC(2026, 5, 22, 2, 26),
    );
  });

  it('-hh:mm offset ISO', () => {
    // 10:26 at -05:00 == 15:26 UTC
    expect(parseUtcDate('2026-06-22T10:26:00-05:00').getTime()).toBe(
      Date.UTC(2026, 5, 22, 15, 26),
    );
  });
});

describe('parseUtcDate — "… UTC[±H]" human formats', () => {
  it('bare "… UTC" → UTC', () => {
    expect(parseUtcDate('2026-06-22 10:26:00 UTC').getTime()).toBe(UTC_2026_06_22_1026);
  });

  it('"… UTC+8" applies the offset (20:00 UTC+8 == 12:00 UTC)', () => {
    expect(parseUtcDate('2026-06-30 20:00:00 UTC+8').getTime()).toBe(
      Date.UTC(2026, 5, 30, 12, 0),
    );
  });

  it('"… UTC-5"', () => {
    expect(parseUtcDate('2026-06-22 10:00:00 UTC-5').getTime()).toBe(
      Date.UTC(2026, 5, 22, 15, 0),
    );
  });

  it('"… UTC+5:30" half-hour offset', () => {
    // 10:26 at UTC+5:30 == 04:56 UTC
    expect(parseUtcDate('2026-06-22 10:26:00 UTC+5:30').getTime()).toBe(
      Date.UTC(2026, 5, 22, 4, 56),
    );
  });
});

describe('parseUtcDate — Date passthrough + invalids', () => {
  it('Date → a COPY of the same instant (not the same reference)', () => {
    const d = new Date(UTC_2026_06_22_1026);
    const out = parseUtcDate(d);
    expect(out.getTime()).toBe(UTC_2026_06_22_1026);
    expect(out).not.toBe(d);
  });

  it('returns a Date instance', () => {
    expect(parseUtcDate('2026-06-22T10:26')).toBeInstanceOf(Date);
  });

  it('empty string → Invalid Date', () => {
    expect(Number.isNaN(parseUtcDate('').getTime())).toBe(true);
  });

  it('garbage → Invalid Date', () => {
    expect(Number.isNaN(parseUtcDate('not-a-date').getTime())).toBe(true);
  });

  it('non-finite number → Invalid Date', () => {
    expect(Number.isNaN(parseUtcDate(NaN).getTime())).toBe(true);
  });
});

describe('formatUtc (the canonical human-readable display)', () => {
  it('renders "yyyy-MM-dd HH:mm:ss UTC"', () => {
    expect(formatUtc('2026-06-22T10:26')).toBe('2026-06-22 10:26:00 UTC');
  });

  it('accepts unix seconds', () => {
    expect(formatUtc(1_782_743_397)).toBe(formatUtc('2026-06-29T14:29:57Z'));
  });

  it('accepts a Z-ISO string', () => {
    expect(formatUtc('2026-06-22T10:26:00.000Z')).toBe('2026-06-22 10:26:00 UTC');
  });

  it('normalizes an offset string to its UTC wall-clock', () => {
    expect(formatUtc('2026-06-30 20:00:00 UTC+8')).toBe('2026-06-30 12:00:00 UTC');
  });

  it('invalid → "—"', () => {
    expect(formatUtc('nope')).toBe('—');
  });
});

describe('toIsoString (storage / transport / copy)', () => {
  it('renders Z-suffixed ISO', () => {
    expect(toIsoString('2026-06-22T10:26')).toBe('2026-06-22T10:26:00.000Z');
  });

  it('from unix seconds', () => {
    expect(toIsoString(1_782_743_397)).toBe('2026-06-29T14:29:57.000Z');
  });

  it('invalid → ""', () => {
    expect(toIsoString('')).toBe('');
  });

  it('round-trips through parseUtcDate', () => {
    expect(parseUtcDate(toIsoString('2026-06-22T10:26')).getTime()).toBe(
      UTC_2026_06_22_1026,
    );
  });
});

describe('toUnixSeconds (on-chain / value computation)', () => {
  it('floors sub-second instants before the Unix epoch', () => {
    expect(toUnixSeconds(new Date(-1))).toBe(-1);
    expect(toUnixSeconds(new Date(-1001))).toBe(-2);
  });
  it('floors a zoneless-UTC string to seconds', () => {
    expect(toUnixSeconds('2026-06-22T10:26')).toBe(UTC_2026_06_22_1026 / 1000);
  });

  it('from a ms epoch', () => {
    expect(toUnixSeconds(1_782_743_397_123)).toBe(1_782_743_397);
  });

  it('invalid → NaN', () => {
    expect(Number.isNaN(toUnixSeconds('nope'))).toBe(true);
  });
});

describe('utcOffsetLabel (viewer-local offset)', () => {
  afterEach(() => vi.restoreAllMocks());
  const withOffset = (mins: number) =>
    vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(mins);

  it('UTC (offset 0)', () => {
    withOffset(0);
    expect(utcOffsetLabel(new Date())).toBe('UTC');
  });

  it('UTC+8 (getTimezoneOffset returns -480)', () => {
    withOffset(-480);
    expect(utcOffsetLabel(new Date())).toBe('UTC+8');
  });

  it('UTC-5 (offset +300)', () => {
    withOffset(300);
    expect(utcOffsetLabel(new Date())).toBe('UTC-5');
  });

  it('UTC+5:30 half-hour (offset -330)', () => {
    withOffset(-330);
    expect(utcOffsetLabel(new Date())).toBe('UTC+5:30');
  });
});

describe('formatLocal (input echo / cross-check only)', () => {
  it('round-trips to the same instant regardless of runner zone', () => {
    // The printed offset lets parseUtcDate recover the exact instant, so this
    // invariant holds in any timezone without hard-coding the runner offset.
    for (const input of ['2026-06-22T10:26', '2026-06-30T20:00:00Z', 1_782_743_397] as const) {
      expect(parseUtcDate(formatLocal(input)).getTime()).toBe(
        parseUtcDate(input).getTime(),
      );
    }
  });

  it('has the "yyyy-MM-dd HH:mm:ss UTC…" shape', () => {
    expect(formatLocal('2026-06-22T10:26')).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC([+-]\d{1,2}(:\d{2})?)?$/,
    );
  });

  it('invalid → "—"', () => {
    expect(formatLocal('')).toBe('—');
  });
});
