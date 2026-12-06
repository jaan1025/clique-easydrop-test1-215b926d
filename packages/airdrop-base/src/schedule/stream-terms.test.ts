import { describe, expect, it } from 'vitest';
import { streamTermsFromSchedule } from './stream-terms';
import { encodePieceDuration } from './piece-duration';
import { calculateClaimableAmount } from '../stream/claimable';
import {
  streamTermsFromEvmPreset,
  streamTermsFromSolanaPreset,
} from '../distributor/preset';
import { toWadPercent } from '../scale';

const base = {
  cliffSeconds: 100n,
  vestingSeconds: 900n,
  startUnlockPercent: 10,
  cliffUnlockPercent: 20,
  isFixedStart: true,
  startTimeUnix: 1_000n as bigint | null,
  pieceDuration: 0n,
};

describe('streamTermsFromSchedule', () => {
  it('fixed start anchors at the schedule start; times are duration sums', () => {
    expect(
      streamTermsFromSchedule(base, {
        amount: 1_000n,
        chainKind: 'evm',
        now: 5_000n,
      }),
    ).toEqual({
      chainKind: 'evm',
      startTime: 1_000n,
      cliffTime: 1_100n,
      endTime: 2_000n,
      amount: 1_000n,
      startUnlockPercentage: 10n ** 17n, // 10% in EVM WAD (same scaler the preset deploy uses)
      cliffUnlockPercentage: 2n * 10n ** 17n,
      pieceDuration: 0n,
    });
  });

  it('flexible start anchors at `now` (a claim now would start the stream now)', () => {
    const flexible = { ...base, isFixedStart: false, startTimeUnix: null };
    const terms = streamTermsFromSchedule(flexible, {
      amount: 1_000n,
      chainKind: 'evm',
      now: 5_000n,
    });
    expect(terms.startTime).toBe(5_000n);
    expect(terms.cliffTime).toBe(5_100n);
    expect(terms.endTime).toBe(6_000n);
  });

  it('Solana percents lift bps → WAD_SOL (mirrors streamTermsFromSolanaPreset)', () => {
    const terms = streamTermsFromSchedule(base, {
      amount: 1_000n,
      chainKind: 'solana',
      now: 5_000n,
    });
    expect(terms.startUnlockPercentage).toBe(100_000_000n); // 10% of 1e9
    expect(terms.cliffUnlockPercentage).toBe(200_000_000n);
  });

  it('passes an encoded calendar-mode pieceDuration through untouched', () => {
    const monthly = encodePieceDuration('monthly');
    const terms = streamTermsFromSchedule(
      { ...base, pieceDuration: monthly },
      { amount: 1_000n, chainKind: 'solana', now: 5_000n },
    );
    expect(terms.pieceDuration).toBe(monthly);
  });

  it('float percents round-trip the deploy path (parity with the preset lifts)', () => {
    // The SAME `toWadPercent` writes the deployed preset; the simulated terms
    // must equal what the preset read-back would produce, even for percents
    // whose float division is imprecise (33.333 / 100).
    const schedule = { ...base, startUnlockPercent: 33.333 };

    const evm = streamTermsFromSchedule(schedule, {
      amount: 1_000n,
      chainKind: 'evm',
      now: 5_000n,
    });
    const evmFromPreset = streamTermsFromEvmPreset(
      {
        startTime: 1_000n,
        cliffDuration: 100n,
        vestingDuration: 900n,
        startUnlockPercentage: toWadPercent(33.333, 'evm'),
        cliffUnlockPercentage: toWadPercent(20, 'evm'),
        pieceDuration: 0n,
        isFixedStart: true,
      },
      1_000n,
      5_000n,
    );
    expect(evm.startUnlockPercentage).toBe(evmFromPreset.startUnlockPercentage);

    const solana = streamTermsFromSchedule(schedule, {
      amount: 1_000n,
      chainKind: 'solana',
      now: 5_000n,
    });
    const solanaFromPreset = streamTermsFromSolanaPreset(
      {
        startTime: 1_000n,
        cliffDuration: 100n,
        vestingDuration: 900n,
        startUnlockBps: Number(toWadPercent(33.333, 'solana')),
        cliffUnlockBps: Number(toWadPercent(20, 'solana')),
        pieceDuration: new Uint8Array(32),
        isFixedStart: true,
      },
      1_000n,
      5_000n,
    );
    expect(solana.startUnlockPercentage).toBe(
      solanaFromPreset.startUnlockPercentage,
    );
  });

  it('feeds the claimable twin: 10% TGE + 20% cliff + linear remainder', () => {
    // Halfway through the 900s post-cliff window (elapsed 450):
    // 100 (TGE) + 200 (cliff) + 700 × 450/900 = 650 of 1000.
    const terms = streamTermsFromSchedule(base, {
      amount: 1_000n,
      chainKind: 'evm',
      now: 1_550n,
    });
    const { totalUnlocked, claimable } = calculateClaimableAmount(
      terms,
      1_550n,
      0n,
    );
    expect(totalUnlocked).toBe(650n);
    expect(claimable).toBe(650n);
  });
});
