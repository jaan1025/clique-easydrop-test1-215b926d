import { describe, expect, it } from 'vitest';
import { WAD_SOL } from '../scale';
import { streamTermsFromEvmPreset } from './preset';
import { streamTermsFromSolanaPreset } from './preset';

describe('streamTermsFromEvmPreset [golden-test]', () => {
  it('resolves fixed start + derives cliff/end, carries chainKind', () => {
    const data = streamTermsFromEvmPreset(
      {
        startTime: 1000n,
        cliffDuration: 1000n,
        vestingDuration: 3000n,
        startUnlockPercentage: '100000000000000000',
        cliffUnlockPercentage: '50000000000000000',
        pieceDuration: 0n,
        isFixedStart: true,
      },
      1_000_000_000n,
      9999n,
    );
    expect(data).toEqual({
      chainKind: 'evm',
      startTime: 1000n,
      cliffTime: 2000n,
      endTime: 5000n,
      amount: 1_000_000_000n,
      startUnlockPercentage: 100_000_000_000_000_000n,
      cliffUnlockPercentage: 50_000_000_000_000_000n,
      pieceDuration: 0n,
    });
  });

  it('flexible start uses now', () => {
    const data = streamTermsFromEvmPreset(
      {
        startTime: 1000n,
        cliffDuration: 0n,
        vestingDuration: 100n,
        startUnlockPercentage: '0',
        cliffUnlockPercentage: '0',
        pieceDuration: 0n,
        isFixedStart: false,
      },
      1n,
      777n,
    );
    expect(data.startTime).toBe(777n);
  });
});

describe('streamTermsFromSolanaPreset [golden-test]', () => {
  it('converts BPS→WAD_SOL and decodes 32-byte pieceDuration', () => {
    const pd = new Array(32).fill(0);
    pd[23] = 1; // monthly mode
    pd[31] = 1;
    const data = streamTermsFromSolanaPreset(
      {
        startTime: 1000n,
        cliffDuration: 1000n,
        vestingDuration: 3000n,
        startUnlockBps: 1000, // 10%
        cliffUnlockBps: 500, // 5%
        pieceDuration: pd,
        isFixedStart: true,
      },
      1_000_000_000n,
      9999n,
    );
    expect(data.chainKind).toBe('solana');
    // (1000 * 1e9) / 10000 = 1e8
    expect(data.startUnlockPercentage).toBe((1000n * WAD_SOL) / 10_000n);
    expect(data.cliffUnlockPercentage).toBe((500n * WAD_SOL) / 10_000n);
    expect(data.pieceDuration).toBe((1n << 64n) | 1n);
    expect(data.startTime).toBe(1000n);
    expect(data.endTime).toBe(5000n);
  });
});
