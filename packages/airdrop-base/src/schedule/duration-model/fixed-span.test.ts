import { describe, expect, it } from 'vitest';
import { resolveDurations } from './fixed-span';
import type { DurationModelInput } from './types';

const base: DurationModelInput = {
  cliffValue: 3,
  cliffUnit: 'months',
  durationValue: 12,
  durationUnit: 'months',
  interval: 'monthly',
  referenceUnixSeconds: 0n,
};

describe('fixed-span resolveDurations (mode-0, 30/90/365-day)', () => {
  it('cliff/vesting = fixed spans; piece = mode-0 raw interval seconds', () => {
    expect(resolveDurations(base)).toEqual({
      cliffSeconds: 7_776_000n, // 3 × 30d
      vestingSeconds: 31_104_000n, // 12 × 30d (NOT a 365-day calendar year)
      pieceDuration: 2_592_000n, // monthly mode-0 = 30d seconds
    });
  });

  it('continuous interval → piece = 1n; reference is IGNORED', () => {
    const r = resolveDurations({ ...base, interval: 'continuous', referenceUnixSeconds: 999n });
    expect(r.pieceDuration).toBe(1n);
    expect(r.vestingSeconds).toBe(31_104_000n);
  });

  it('quarters/years use fixed 90/365-day spans + mode-0 piece', () => {
    const q = resolveDurations({ ...base, durationValue: 2, durationUnit: 'quarters', interval: 'quarterly' });
    expect(q.vestingSeconds).toBe(15_552_000n); // 2 × 90d
    expect(q.pieceDuration).toBe(7_776_000n);
    const y = resolveDurations({ ...base, durationValue: 1, durationUnit: 'years', interval: 'yearly' });
    expect(y.vestingSeconds).toBe(31_536_000n); // 1 × 365d
    expect(y.pieceDuration).toBe(31_536_000n);
  });

  it('string values (stored config shape) resolve identically', () => {
    expect(resolveDurations({ ...base, cliffValue: '3', durationValue: '12' }).vestingSeconds).toBe(31_104_000n);
  });
});
