import { describe, expect, it } from 'vitest';
import { evmPenaltyAmount } from './penalty-evm';
import { solanaPenaltyAmount } from './penalty-solana';
import { penaltyOutcome } from './outcome';
import type { PenaltyTerms } from '../types';

const WAD_SOL = 1_000_000_000n;

/**
 * EVM arm — bit-for-bit mirror of `LinearPenaltyHook.getPenalty`:
 * hardcoded 100%→0 linear decay, SINGLE floor (`amount * restTime / totalTime`).
 */
describe('evmPenaltyAmount', () => {
  const terms = { beginTime: 1_000n, endTime: 2_000n };

  it('before beginTime → full amount forfeited', () => {
    expect(evmPenaltyAmount(1_000_000n, terms, 999n)).toBe(1_000_000n);
  });

  it('at beginTime → still the full amount (rest == total)', () => {
    expect(evmPenaltyAmount(1_000_000n, terms, 1_000n)).toBe(1_000_000n);
  });

  it('midpoint → half, floored', () => {
    expect(evmPenaltyAmount(1_000_000n, terms, 1_500n)).toBe(500_000n);
    expect(evmPenaltyAmount(101n, terms, 1_500n)).toBe(50n);
  });

  it('single-floor semantics: amount*rest/total in one division', () => {
    // 10 * 2 / 3 = 6.66… → 6 (NOT floor(10 * floor-rate) style two-step)
    expect(evmPenaltyAmount(10n, { beginTime: 0n, endTime: 3n }, 1n)).toBe(6n);
  });

  it('last second before end → dust only', () => {
    expect(evmPenaltyAmount(12_345n, terms, 1_999n)).toBe(12n);
    expect(evmPenaltyAmount(999n, terms, 1_999n)).toBe(0n);
  });

  it('at/after endTime → zero', () => {
    expect(evmPenaltyAmount(1_000_000n, terms, 2_000n)).toBe(0n);
    expect(evmPenaltyAmount(1_000_000n, terms, 9_999n)).toBe(0n);
  });

  it('zero-width window (begin == end) never divides by zero', () => {
    // The contract can't store this (setPenaltyConfig requires begin < end),
    // but the mirror must stay total: before → full, at/after → zero.
    const degenerate = { beginTime: 1_000n, endTime: 1_000n };
    expect(evmPenaltyAmount(500n, degenerate, 999n)).toBe(500n);
    expect(evmPenaltyAmount(500n, degenerate, 1_000n)).toBe(0n);
  });
});

/**
 * Solana arm — bit-for-bit mirror of `penalty.rs::calculate_penalty_amount`:
 * start→end WAD-rate interpolation (floor-divided BEFORE add/subtract), then
 * `amount * rate / WAD` (second floor). Deliberately a DIFFERENT rounding shape
 * from the EVM arm — never merge them.
 */
describe('solanaPenaltyAmount', () => {
  const window = { beginTime: 1_000n, endTime: 2_000n };

  it('before beginTime → startPenalty rate', () => {
    const terms = { ...window, startPenalty: WAD_SOL, endPenalty: 0n };
    expect(solanaPenaltyAmount(1_000_000n, terms, 999n)).toBe(1_000_000n);
  });

  it('at beginTime → startPenalty rate (elapsed = 0)', () => {
    const terms = { ...window, startPenalty: WAD_SOL / 2n, endPenalty: 0n };
    expect(solanaPenaltyAmount(1_000_000n, terms, 1_000n)).toBe(500_000n);
  });

  it('decreasing midpoint 100%→0 → half', () => {
    const terms = { ...window, startPenalty: WAD_SOL, endPenalty: 0n };
    expect(solanaPenaltyAmount(1_000_000n, terms, 1_500n)).toBe(500_000n);
  });

  it('increasing arm (start < end) interpolates upward', () => {
    const terms = { ...window, startPenalty: 0n, endPenalty: WAD_SOL / 2n };
    expect(solanaPenaltyAmount(1_000_000n, terms, 1_500n)).toBe(250_000n);
  });

  it('rate floors BEFORE applying: two-step floor pinned', () => {
    // rate = 0 + floor(1e9 * 1 / 3) = 333_333_333; 9 * rate / 1e9 = 2.999… → 2
    const terms = {
      beginTime: 0n,
      endTime: 3n,
      startPenalty: 0n,
      endPenalty: WAD_SOL,
    };
    expect(solanaPenaltyAmount(9n, terms, 1n)).toBe(2n);
  });

  it('at/after endTime → endPenalty rate', () => {
    const terms = { ...window, startPenalty: WAD_SOL, endPenalty: WAD_SOL / 4n };
    expect(solanaPenaltyAmount(1_000_000n, terms, 2_000n)).toBe(250_000n);
    expect(solanaPenaltyAmount(1_000_000n, terms, 9_999n)).toBe(250_000n);
  });

  it('zero-width window (begin == end) never divides by zero', () => {
    const degenerate = {
      beginTime: 1_000n,
      endTime: 1_000n,
      startPenalty: WAD_SOL,
      endPenalty: WAD_SOL / 4n,
    };
    expect(solanaPenaltyAmount(1_000_000n, degenerate, 999n)).toBe(1_000_000n);
    expect(solanaPenaltyAmount(1_000_000n, degenerate, 1_000n)).toBe(250_000n);
  });
});

/**
 * Strategy outcome — the penalty hook consumes ONLY the forfeited slice (it
 * transfers nothing; the recipient's remainder flows through the fallback).
 * ONE evaluation serves the quote (`atUnix` = now) and the attribution
 * (`atUnix` = the recorded claim instant) — the hook is pure in
 * (slice, terms, instant).
 */
describe('penaltyOutcome', () => {
  const evmTerms: PenaltyTerms = {
    chainKind: 'evm',
    beginTime: 1_000n,
    endTime: 2_000n,
  };
  const solTerms: PenaltyTerms = {
    chainKind: 'solana',
    beginTime: 1_000n,
    endTime: 2_000n,
    startPenalty: WAD_SOL,
    endPenalty: 0n,
  };

  it('consumed == forfeited, and the hook itself never claims', () => {
    expect(penaltyOutcome(1_000_000n, evmTerms, 1_500n)).toEqual({
      kind: 'linearPenaltyHook',
      consumed: 500_000n,
      claimed: 0n,
      forfeited: 500_000n,
    });
  });

  it('dispatches by the terms chainKind', () => {
    expect(penaltyOutcome(1_000_000n, solTerms, 1_500n)).toEqual({
      kind: 'linearPenaltyHook',
      consumed: 500_000n,
      claimed: 0n,
      forfeited: 500_000n,
    });
  });

  it('window edges: full forfeit before begin, none at/after end', () => {
    expect(penaltyOutcome(1_000_000n, evmTerms, 999n)).toEqual({
      kind: 'linearPenaltyHook',
      consumed: 1_000_000n,
      claimed: 0n,
      forfeited: 1_000_000n,
    });
    expect(penaltyOutcome(1_000_000n, solTerms, 2_000n)).toEqual({
      kind: 'linearPenaltyHook',
      consumed: 0n,
      claimed: 0n,
      forfeited: 0n,
    });
  });
});
