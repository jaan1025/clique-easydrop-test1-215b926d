import { describe, expect, it } from 'vitest';
import {
  defaultReferenceUnixSeconds,
  durationFromSeconds,
  durationToSeconds,
  fixedSpanSeconds,
} from './seconds';

const REF = BigInt(Date.UTC(2026, 0, 1) / 1000);

describe('durationToSeconds [golden-test]', () => {
  it.each([
    { unit: 'days', value: 2, days: 2 },
    { unit: 'weeks', value: 2, days: 14 },
    { unit: 'months', value: 1, days: 31 },
    { unit: 'quarters', value: 1, days: 90 },
    { unit: 'years', value: 4, days: 1461 },
  ] as const)('continuous supports $value $unit without losing the duration', ({ unit, value, days }) => {
    expect(
      durationToSeconds({ interval: 'continuous', value, unit, referenceUnixSeconds: REF }),
    ).toBe(BigInt(days) * 86_400n);
  });

  it('linear units are exact', () => {
    expect(
      durationToSeconds({
        interval: 'daily',
        value: 3,
        unit: 'days',
        referenceUnixSeconds: REF,
      }),
    ).toBe(259_200n);
  });

  it('calendar units walk real UTC months from the reference', () => {
    expect(
      durationToSeconds({
        interval: 'monthly',
        value: 6,
        unit: 'months',
        referenceUnixSeconds: REF,
      }),
    ).toBe(15_638_400n);
    expect(
      durationToSeconds({
        interval: 'yearly',
        value: 1,
        unit: 'years',
        referenceUnixSeconds: REF,
      }),
    ).toBe(31_536_000n);
  });
});

describe('durationFromSeconds [golden-test]', () => {
  it('inverts linear seconds', () => {
    expect(durationFromSeconds(259_200n, 'daily')).toEqual({
      value: 3,
      unit: 'days',
    });
    expect(durationFromSeconds(604_800n, 'weekly')).toEqual({
      value: 1,
      unit: 'weeks',
    });
  });

  it('snaps calendar seconds to the interval multiple (legacy formatDurationWithMode)', () => {
    expect(durationFromSeconds(15_552_000n, 'monthly')).toEqual({
      value: 2,
      unit: 'quarters',
    });
  });
});

describe('defaultReferenceUnixSeconds', () => {
  it.each([
    ['2026-01-31T23:59:59.999Z', '2026-02-01T00:00:00.000Z'],
    ['2026-12-31T23:59:59.999Z', '2027-01-01T00:00:00.000Z'],
    ['2024-02-29T00:30:00.000Z', '2024-03-01T00:00:00.000Z'],
    ['2026-03-01T00:00:00.000Z', '2026-04-01T00:00:00.000Z'],
  ])('advances %s to the next UTC month', (now, expected) => {
    expect(defaultReferenceUnixSeconds(Date.parse(now))).toBe(BigInt(Date.parse(expected) / 1000));
  });

  it('returns first of next UTC month at 00:00:00', () => {
    const ref = defaultReferenceUnixSeconds(Date.UTC(2026, 0, 15, 12, 0, 0));
    expect(new Date(Number(ref) * 1000).toISOString()).toBe(
      '2026-02-01T00:00:00.000Z',
    );
  });
});

describe('fixedSpanSeconds (airdrop fixed-span — NOT calendar)', () => {
  // Pins the exact values the on-chain airdrop preset deploys (30/90/365-day
  // model). Must equal the legacy SECONDS_PER_UNIT × value, byte-for-byte.
  it('pins the per-unit fixed spans (value=1)', () => {
    expect(fixedSpanSeconds(1, 'days')).toBe(86_400n);
    expect(fixedSpanSeconds(1, 'weeks')).toBe(604_800n);
    expect(fixedSpanSeconds(1, 'months')).toBe(2_592_000n); // 30d
    expect(fixedSpanSeconds(1, 'quarters')).toBe(7_776_000n); // 90d
    expect(fixedSpanSeconds(1, 'years')).toBe(31_536_000n); // 365d
  });

  it('12 months = 360 days (the deployed lock span), NOT a calendar year', () => {
    expect(fixedSpanSeconds(12, 'months')).toBe(31_104_000n);
    expect(fixedSpanSeconds(12, 'months')).not.toBe(fixedSpanSeconds(1, 'years'));
  });

  it('accepts a string value (the stored config shape)', () => {
    expect(fixedSpanSeconds('12', 'months')).toBe(31_104_000n);
  });

  it('partial/invalid input → 0n (never throws)', () => {
    expect(fixedSpanSeconds('', 'months')).toBe(0n);
    expect(fixedSpanSeconds('abc', 'months')).toBe(0n);
    expect(fixedSpanSeconds(Number.NaN, 'months')).toBe(0n);
  });
});
