import { describe, expect, it } from 'vitest';
import { deriveUnlockSplit, resolvePhase } from './phases';
import type { StreamTerms } from './terms';

// Characterization tests for the chain-free part of the claimable twin:
// the phase branch (resolvePhase) and the start/cliff unlock pool math
// (deriveUnlockSplit). Values traced from the real source.

const WAD_EVM = 10n ** 18n;
const WAD_SOL = 10n ** 9n;

function stream(overrides: Partial<StreamTerms>): StreamTerms {
  return {
    chainKind: 'evm',
    startTime: 100n,
    cliffTime: 200n,
    endTime: 300n,
    amount: 1_000n,
    startUnlockPercentage: 0n,
    cliffUnlockPercentage: 0n,
    pieceDuration: 0n,
    ...overrides,
  };
}

describe('resolvePhase', () => {
  const s = stream({ startTime: 100n, cliffTime: 200n, endTime: 300n });

  it('before_start when now strictly before startTime', () => {
    expect(resolvePhase(s, 99n)).toBe('before_start');
  });

  it('NOT before_start exactly at startTime (>= boundary)', () => {
    // now === startTime falls through to the cliff branch (now < cliffTime).
    expect(resolvePhase(s, 100n)).toBe('cliff');
  });

  it('cliff between startTime (inclusive) and cliffTime (exclusive)', () => {
    expect(resolvePhase(s, 199n)).toBe('cliff');
  });

  it('vesting exactly at cliffTime (cliff branch is now < cliffTime)', () => {
    expect(resolvePhase(s, 200n)).toBe('vesting');
  });

  it('vesting between cliffTime and endTime', () => {
    expect(resolvePhase(s, 299n)).toBe('vesting');
  });

  it('complete exactly at endTime (>= endTime wins, checked before cliff)', () => {
    expect(resolvePhase(s, 300n)).toBe('complete');
  });

  it('complete past endTime', () => {
    expect(resolvePhase(s, 10_000n)).toBe('complete');
  });

  it('complete takes precedence over cliff when endTime <= cliffTime (degenerate ordering)', () => {
    // endTime check runs before the cliff check, so a now past endTime is
    // complete even if cliffTime is later.
    const degenerate = stream({ startTime: 0n, cliffTime: 500n, endTime: 100n });
    expect(resolvePhase(degenerate, 100n)).toBe('complete');
  });

  it('zero-width stream (start === end): now at the boundary is complete', () => {
    const zero = stream({ startTime: 100n, cliffTime: 100n, endTime: 100n });
    expect(resolvePhase(zero, 100n)).toBe('complete');
    expect(resolvePhase(zero, 99n)).toBe('before_start');
  });
});

describe('deriveUnlockSplit', () => {
  it('zero unlock percentages: whole amount is the vesting pool', () => {
    const pools = deriveUnlockSplit(
      stream({ amount: 1_000n, startUnlockPercentage: 0n, cliffUnlockPercentage: 0n }),
    );
    expect(pools).toEqual({
      startUnlockAmount: 0n,
      cliffUnlockAmount: 0n,
      vestingPool: 1_000n,
    });
  });

  it('EVM wad (1e18): 10% start + 25% cliff unlock', () => {
    const pools = deriveUnlockSplit(
      stream({
        chainKind: 'evm',
        amount: 1_000n,
        startUnlockPercentage: WAD_EVM / 10n, // 10%
        cliffUnlockPercentage: WAD_EVM / 4n, // 25%
      }),
    );
    expect(pools.startUnlockAmount).toBe(100n);
    expect(pools.cliffUnlockAmount).toBe(250n);
    expect(pools.vestingPool).toBe(650n);
  });

  it('Solana wad (1e9): same percentages resolve via wadFor(solana)', () => {
    const pools = deriveUnlockSplit(
      stream({
        chainKind: 'solana',
        amount: 1_000n,
        startUnlockPercentage: WAD_SOL / 10n, // 10%
        cliffUnlockPercentage: WAD_SOL / 4n, // 25%
      }),
    );
    expect(pools.startUnlockAmount).toBe(100n);
    expect(pools.cliffUnlockAmount).toBe(250n);
    expect(pools.vestingPool).toBe(650n);
  });

  it('full 100% start unlock leaves an empty vesting pool', () => {
    const pools = deriveUnlockSplit(
      stream({ amount: 1_000n, startUnlockPercentage: WAD_EVM }),
    );
    expect(pools.startUnlockAmount).toBe(1_000n);
    expect(pools.vestingPool).toBe(0n);
  });

  it('integer-division truncation: 1 unit at 33% of 1e18 wad floors to 0', () => {
    const pools = deriveUnlockSplit(
      stream({ amount: 1n, startUnlockPercentage: WAD_EVM / 3n }),
    );
    // (1 * 333...333) / 1e18 == 0 by bigint floor division.
    expect(pools.startUnlockAmount).toBe(0n);
    expect(pools.vestingPool).toBe(1n);
  });

  it('zero amount yields all-zero pools', () => {
    const pools = deriveUnlockSplit(
      stream({ amount: 0n, startUnlockPercentage: WAD_EVM / 2n, cliffUnlockPercentage: WAD_EVM / 2n }),
    );
    expect(pools).toEqual({
      startUnlockAmount: 0n,
      cliffUnlockAmount: 0n,
      vestingPool: 0n,
    });
  });

  it('over-100% combined percentages drive the vesting pool negative (no clamp)', () => {
    // deriveUnlockSplit does NOT clamp — start+cliff > amount underflows the pool.
    const pools = deriveUnlockSplit(
      stream({
        amount: 1_000n,
        startUnlockPercentage: WAD_EVM, // 100%
        cliffUnlockPercentage: WAD_EVM / 2n, // 50%
      }),
    );
    expect(pools.startUnlockAmount).toBe(1_000n);
    expect(pools.cliffUnlockAmount).toBe(500n);
    expect(pools.vestingPool).toBe(-500n);
  });
});
