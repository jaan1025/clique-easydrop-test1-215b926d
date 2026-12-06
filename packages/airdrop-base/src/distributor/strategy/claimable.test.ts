import { describe, expect, it } from 'vitest';
import { configurationClaimable } from './claimable';
import { transferOutcome } from './transfer/outcome';
import { lockOutcome } from './lock/outcome';
import { customOutcome } from './custom/outcome';
import type { Configuration } from './types';

const WAD_SOL = 1_000_000_000n;

describe('per-strategy outcomes (one evaluation for quote AND attribution)', () => {
  it('transfer delivers its whole slice to the wallet — no forfeit, no lock', () => {
    expect(transferOutcome(1_000n)).toEqual({
      kind: 'transferHook',
      consumed: 1_000n,
      claimed: 1_000n,
    });
  });

  it('lock consumes its whole slice into the stream, delivering nothing now', () => {
    expect(lockOutcome(1_000n)).toEqual({
      kind: 'lockHook',
      consumed: 1_000n,
      claimed: 0n,
      locked: 1_000n,
    });
  });

  it('custom assumes full delivery (mirrors the claim-path resolvers)', () => {
    expect(customOutcome(1_000n)).toEqual({
      kind: 'customHook',
      consumed: 1_000n,
      claimed: 1_000n,
    });
  });
});

/** The Solana 60% transfer (fallback) + 40% penalty configuration from prod. */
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

describe('configurationClaimable', () => {
  const amount = 10_000_000_000n;

  it('penalty at full rate: 40% slice forfeited, fallback delivers 60%', () => {
    const { total, byStrategy } = configurationClaimable({
      configuration: solanaTransferPenalty,
      amount,
      atUnix: 999n,
    });
    expect(byStrategy[1]).toEqual({
      kind: 'linearPenaltyHook',
      consumed: 4_000_000_000n,
      claimed: 0n,
      forfeited: 4_000_000_000n,
    });
    // Fallback absorbs amount − Σ consumed, exactly like the contract loop.
    expect(byStrategy[0]).toEqual({
      kind: 'transferHook',
      consumed: 6_000_000_000n,
      claimed: 6_000_000_000n,
    });
    expect(total).toEqual({
      consumed: amount,
      claimed: 6_000_000_000n,
      forfeited: 4_000_000_000n,
      locked: 0n,
    });
  });

  it('penalty mid-window: half the slice forfeited', () => {
    const { total } = configurationClaimable({
      configuration: solanaTransferPenalty,
      amount,
      atUnix: 1_500n,
    });
    expect(total).toEqual({
      consumed: amount,
      claimed: 8_000_000_000n,
      forfeited: 2_000_000_000n,
      locked: 0n,
    });
  });

  it('penalty window over: everything delivered', () => {
    const { total } = configurationClaimable({
      configuration: solanaTransferPenalty,
      amount,
      atUnix: 2_000n,
    });
    expect(total).toEqual({
      consumed: amount,
      claimed: amount,
      forfeited: 0n,
      locked: 0n,
    });
  });

  it('EVM lock 30% + transfer fallback 70%', () => {
    const configuration: Configuration = {
      chainKind: 'evm',
      fallbackIndex: 1,
      strategies: [
        { kind: 'lockHook', proportion: 3n * 10n ** 17n },
        { kind: 'transferHook', proportion: 7n * 10n ** 17n },
      ],
    };
    const { total, byStrategy } = configurationClaimable({
      configuration,
      amount: 1_000n,
      atUnix: 0n,
    });
    expect(byStrategy[0]).toEqual({
      kind: 'lockHook',
      consumed: 300n,
      claimed: 0n,
      locked: 300n,
    });
    expect(byStrategy[1]).toEqual({
      kind: 'transferHook',
      consumed: 700n,
      claimed: 700n,
    });
    expect(total).toEqual({
      consumed: 1_000n,
      claimed: 700n,
      forfeited: 0n,
      locked: 300n,
    });
  });

  it('missing penalty terms behave like an unset EVM config (zero penalty)', () => {
    const configuration: Configuration = {
      chainKind: 'evm',
      fallbackIndex: 0,
      strategies: [
        { kind: 'transferHook', proportion: 6n * 10n ** 17n },
        { kind: 'linearPenaltyHook', proportion: 4n * 10n ** 17n },
      ],
    };
    const { total } = configurationClaimable({
      configuration,
      amount: 1_000n,
      atUnix: 0n,
    });
    expect(total).toEqual({
      consumed: 1_000n,
      claimed: 1_000n,
      forfeited: 0n,
      locked: 0n,
    });
  });

  it('no fallback (index == length): only strategies consume', () => {
    const configuration: Configuration = {
      chainKind: 'solana',
      fallbackIndex: 1,
      strategies: [
        {
          kind: 'linearPenaltyHook',
          proportion: WAD_SOL,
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
    const { total } = configurationClaimable({
      configuration,
      amount: 1_000n,
      atUnix: 1_500n,
    });
    // The contract would revert this claim (Σ consumed ≠ amount); the quote just reports.
    expect(total.consumed).toBe(500n);
    expect(total.forfeited).toBe(500n);
    expect(total.claimed).toBe(0n);
  });

  it('over-consuming strategies clamp the fallback remainder at zero', () => {
    const configuration: Configuration = {
      chainKind: 'solana',
      fallbackIndex: 2,
      strategies: [
        { kind: 'transferHook', proportion: 800_000_000n },
        { kind: 'transferHook', proportion: 800_000_000n },
        { kind: 'transferHook', proportion: 0n },
      ],
    };
    const { total, byStrategy } = configurationClaimable({
      configuration,
      amount: 1_000n,
      atUnix: 0n,
    });
    expect(byStrategy[2]).toEqual({
      kind: 'transferHook',
      consumed: 0n,
      claimed: 0n,
    });
    // The malformed-config quote reports what the hooks would consume — MORE
    // than the amount (the contract reverts this claim). `consumed ≤ amount`
    // is NOT an invariant of the quote; see ConfigurationOutcome docs.
    expect(total.consumed).toBe(1_600n);
  });

  it('empty strategies produce a zero outcome with an empty byStrategy', () => {
    const configuration: Configuration = {
      chainKind: 'evm',
      fallbackIndex: 0,
      strategies: [],
    };
    expect(
      configurationClaimable({ configuration, amount: 1_000n, atUnix: 0n }),
    ).toEqual({
      total: { consumed: 0n, claimed: 0n, forfeited: 0n, locked: 0n },
      byStrategy: [],
    });
  });
});
