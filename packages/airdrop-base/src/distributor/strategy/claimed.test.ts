import { describe, expect, it } from 'vitest';
import { configurationClaimed } from './claimed';
import { configurationClaimable } from './claimable';
import type { Configuration } from './types';

const WAD_SOL = 1_000_000_000n;

const solanaTransferPenalty: Configuration = {
  chainKind: 'solana',
  fallbackIndex: 0,
  strategies: [
    { kind: 'transferHook', proportion: 600_000_000n },
    {
      kind: 'linearPenaltyHook',
      proportion: 400_000_000n,
      penalty: {
        chainKind: 'solana',
        beginTime: 1_000n,
        endTime: 2_000n,
        startPenalty: WAD_SOL,
        endPenalty: 0n,
      },
    },
  ],
};

describe('configurationClaimed', () => {
  it('no records → zero outcome, index-aligned byStrategy', () => {
    const { total, byStrategy } = configurationClaimed({
      configuration: solanaTransferPenalty,
      records: [],
    });
    expect(total).toEqual({
      consumed: 0n,
      claimed: 0n,
      forfeited: 0n,
      locked: 0n,
    });
    expect(byStrategy).toHaveLength(2);
  });

  it('one record replays the split at the recorded instant', () => {
    const record = { consumedDelta: 10_000_000_000n, claimAtUnix: 1_500n };
    expect(
      configurationClaimed({
        configuration: solanaTransferPenalty,
        records: [record],
      }),
    ).toEqual(
      configurationClaimable({
        configuration: solanaTransferPenalty,
        amount: record.consumedDelta,
        atUnix: record.claimAtUnix,
      }),
    );
  });

  it('multiple records accumulate per strategy and in total', () => {
    const { total, byStrategy } = configurationClaimed({
      configuration: solanaTransferPenalty,
      records: [
        { consumedDelta: 5_000_000_000n, claimAtUnix: 999n },
        { consumedDelta: 5_000_000_000n, claimAtUnix: 2_000n },
      ],
    });
    // Record 1: 40% slice fully forfeited (2e9), fallback delivers 3e9.
    // Record 2: window over — full 5e9 delivered.
    expect(byStrategy[1]).toEqual({
      kind: 'linearPenaltyHook',
      consumed: 2_000_000_000n,
      claimed: 0n,
      forfeited: 2_000_000_000n,
    });
    expect(byStrategy[0]).toEqual({
      kind: 'transferHook',
      consumed: 8_000_000_000n,
      claimed: 8_000_000_000n,
    });
    expect(total).toEqual({
      consumed: 10_000_000_000n,
      claimed: 8_000_000_000n,
      forfeited: 2_000_000_000n,
      locked: 0n,
    });
  });
});
