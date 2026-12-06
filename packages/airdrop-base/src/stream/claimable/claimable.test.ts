import { describe, expect, it } from 'vitest';
import { WAD_EVM, WAD_SOL } from '../../scale';
import { calculateClaimableAmount } from './claimable';
import type { StreamTerms } from './terms';

const evmBase: StreamTerms = {
  chainKind: 'evm',
  startTime: 1000n,
  cliffTime: 2000n,
  endTime: 5000n,
  amount: 1_000_000_000n,
  startUnlockPercentage: WAD_EVM / 10n, // 10%
  cliffUnlockPercentage: WAD_EVM / 20n, // 5%
  pieceDuration: 0n, // linear
};

describe('EVM vested-portion twin [golden-test]', () => {
  it('before start → nothing unlocked', () => {
    expect(calculateClaimableAmount(evmBase, 500n)).toEqual({
      totalUnlocked: 0n,
      claimable: 0n,
      phase: 'before_start',
    });
  });

  it('cliff phase → only TGE unlock', () => {
    expect(calculateClaimableAmount(evmBase, 1500n)).toEqual({
      totalUnlocked: 100_000_000n,
      claimable: 100_000_000n,
      phase: 'cliff',
    });
  });

  it('linear vesting mid', () => {
    expect(calculateClaimableAmount(evmBase, 3500n)).toEqual({
      totalUnlocked: 575_000_000n,
      claimable: 575_000_000n,
      phase: 'vesting',
    });
  });

  it('complete → everything unlocked', () => {
    expect(calculateClaimableAmount(evmBase, 6000n)).toEqual({
      totalUnlocked: 1_000_000_000n,
      claimable: 1_000_000_000n,
      phase: 'complete',
    });
  });

  it('nets prior claims, floored at 0', () => {
    expect(
      calculateClaimableAmount(evmBase, 3500n, 100_000_000n),
    ).toEqual({
      totalUnlocked: 575_000_000n,
      claimable: 475_000_000n,
      phase: 'vesting',
    });
  });

  it('piecewise (pieceDuration=1000) step-snaps before the multiply, rounds totalPieces up', () => {
    const piecewise = { ...evmBase, pieceDuration: 1000n };
    expect(calculateClaimableAmount(piecewise, 3500n)).toEqual({
      totalUnlocked: 433_333_333n,
      claimable: 433_333_333n,
      phase: 'vesting',
    });
    expect(calculateClaimableAmount(piecewise, 2999n)).toEqual({
      totalUnlocked: 150_000_000n,
      claimable: 150_000_000n,
      phase: 'vesting',
    });
  });
});

const solBase: StreamTerms = {
  chainKind: 'solana',
  startTime: 1000n,
  cliffTime: 2000n,
  endTime: 5000n,
  amount: 1_000_000_000n,
  startUnlockPercentage: WAD_SOL / 10n,
  cliffUnlockPercentage: WAD_SOL / 20n,
  pieceDuration: 0n,
};

describe('Solana vested-portion twin [golden-test]', () => {
  it.each([
    ['2026-01-31T23:59:59Z', 150_000_000n],
    ['2026-02-01T00:00:00Z', 575_000_000n],
  ])('calendar unlock steps at the UTC month boundary: %s', (now, expected) => {
    const cal: StreamTerms = {
      ...solBase,
      startTime: BigInt(Date.parse('2026-01-01T00:00:00Z') / 1000),
      cliffTime: BigInt(Date.parse('2026-01-31T10:30:00Z') / 1000),
      endTime: BigInt(Date.parse('2026-03-31T10:30:00Z') / 1000),
      pieceDuration: (1n << 64n) | 1n,
    };
    expect(calculateClaimableAmount(cal, BigInt(Date.parse(now) / 1000)).totalUnlocked).toBe(expected);
  });

  it('mode 0 interval 0 → linear', () => {
    expect(calculateClaimableAmount(solBase, 3500n)).toEqual({
      totalUnlocked: 575_000_000n,
      claimable: 575_000_000n,
      phase: 'vesting',
    });
  });

  it('mode 0 interval 600 → per-step', () => {
    const step = { ...solBase, pieceDuration: 600n };
    expect(calculateClaimableAmount(step, 3500n)).toEqual({
      totalUnlocked: 490_000_000n,
      claimable: 490_000_000n,
      phase: 'vesting',
    });
  });

  it('mode 1 → UTC calendar months (diffMonths)', () => {
    const cliff = BigInt(Date.UTC(2026, 2, 1) / 1000); // Mar 1
    const end = BigInt(Date.UTC(2026, 8, 1) / 1000); // Sep 1 (6 months)
    const now = BigInt(Date.UTC(2026, 5, 1) / 1000); // Jun 1 (3 months elapsed)
    const cal: StreamTerms = {
      ...solBase,
      startTime: BigInt(Date.UTC(2026, 0, 1) / 1000),
      cliffTime: cliff,
      endTime: end,
      pieceDuration: (1n << 64n) | 1n, // monthly
    };
    expect(calculateClaimableAmount(cal, now)).toEqual({
      totalUnlocked: 575_000_000n,
      claimable: 575_000_000n,
      phase: 'vesting',
    });
  });
});
