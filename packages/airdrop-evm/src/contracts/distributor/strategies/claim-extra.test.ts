import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildEvmClaimExtra } from './claim-extra';
import { HOOK_STRATEGY_ENCODERS } from './hook-encoders';

const WAD = 10n ** 18n;
// Pinned timestamp so penalty `claimAt` is deterministic. Golden vectors below
// were captured with `Math.floor(Date.now()/1000) === FIXED_CLAIM_AT`.
const FIXED_CLAIM_AT = 1718000000n;

afterEach(() => {
  vi.useRealTimers();
});

const withFixedTime = <T>(fn: () => T): T => {
  vi.useFakeTimers();
  vi.setSystemTime(Number(FIXED_CLAIM_AT) * 1000);
  try {
    return fn();
  } finally {
    vi.useRealTimers();
  }
};

describe('buildEvmClaimExtra — golden byte vectors', () => {
  it('single transfer strategy, fallback 0', () => {
    expect(
      buildEvmClaimExtra({
        configurationIndex: 0,
        strategies: [{ proportion: WAD, hookType: 'transfer' }],
        fallbackHook: 0,
        claimable: 1000000000000000000n,
      }),
    ).toBe(
      '0x0000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000de0b6b3a7640000',
    );
  });

  it('two strategies, proportion split, fallback gets remainder', () => {
    expect(
      buildEvmClaimExtra({
        configurationIndex: 2,
        strategies: [
          { proportion: WAD / 4n, hookType: 'transfer' },
          { proportion: (WAD * 3n) / 4n, hookType: 'lock' },
        ],
        fallbackHook: 1,
        claimable: 1000000000000000000n,
      }),
    ).toBe(
      '0x020000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000003782dace9d9000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000a688906bd8b0000',
    );
  });

  it('linear-penalty strategy (claimAt stamped at fixed time), fallback out of range', () => {
    expect(
      withFixedTime(() =>
        buildEvmClaimExtra({
          configurationIndex: 1,
          strategies: [{ proportion: WAD, hookType: 'linear-penalty' }],
          fallbackHook: 5,
          claimable: 500000000000000000n,
        }),
      ),
    ).toBe(
      '0x01000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000006f05b59d3b200000000000000000000000000000000000000000000000000000000000066669980',
    );
  });

  it('coin-flip strategy with choice', () => {
    expect(
      buildEvmClaimExtra({
        configurationIndex: 0,
        strategies: [{ proportion: WAD, hookType: 'transfer-or-coin-flip' }],
        fallbackHook: 5,
        claimable: 777n,
        coinFlipChoice: 1n,
      }),
    ).toBe(
      '0x00000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000000010000000000000000000000000000000000000000000000000000000000000309',
    );
  });
});

describe('HOOK_STRATEGY_ENCODERS — golden byte vectors', () => {
  it('amount-only encoders agree', () => {
    const amount = 12345n;
    const expected =
      '0x0000000000000000000000000000000000000000000000000000000000003039';
    for (const kind of ['transfer', 'transfer-with-cap', 'lock'] as const) {
      expect(HOOK_STRATEGY_ENCODERS[kind].encode({ amount })).toBe(expected);
    }
  });

  it('linear-penalty encodes (amount, claimAt)', () => {
    expect(
      HOOK_STRATEGY_ENCODERS['linear-penalty'].encode({
        amount: 12345n,
        claimAt: FIXED_CLAIM_AT,
      }),
    ).toBe(
      '0x00000000000000000000000000000000000000000000000000000000000030390000000000000000000000000000000000000000000000000000000066669980',
    );
  });

  it('coin-flip encodes (choice, amount)', () => {
    expect(
      HOOK_STRATEGY_ENCODERS['transfer-or-coin-flip'].encode({
        amount: 999n,
        coinFlipChoice: 1n,
      }),
    ).toBe(
      '0x000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000003e7',
    );
  });
});

describe('buildEvmClaimExtra — penalty consumes less than its share', () => {
  const word = (n: bigint) => n.toString(16).padStart(64, '0');
  const base = {
    configurationIndex: 0,
    fallbackHook: 0,
    claimable: 100n * WAD,
    claimAt: FIXED_CLAIM_AT,
  };

  it('sizes the fallback by the penalty-adjusted consumed, not the full share', () => {
    const extra = buildEvmClaimExtra({
      ...base,
      strategies: [
        { proportion: 2n * 10n ** 17n, hookType: 'transfer' }, // 20% — fallback
        {
          proportion: 8n * 10n ** 17n, // 80% — penalty
          hookType: 'linear-penalty',
          consumed: 30n * WAD, // on-chain getPenalty(80) = 30
        },
      ],
    });
    // The penalty strategy still ENCODES its full 80e18 share.
    expect(extra).toContain(word(80n * WAD));
    // Fallback transfer = claimable - consumed = 100 - 30 = 70e18 (delivers the
    // 20% free + the non-forfeited 50 of the 80% vested).
    expect(extra).toContain(word(70n * WAD));
    // NOT the naive claimable - full-share = 100 - 80 = 20e18.
    expect(extra).not.toContain(word(20n * WAD));
  });

  it('without `consumed`, falls back to the full proportional share (golden-stable)', () => {
    const extra = buildEvmClaimExtra({
      ...base,
      strategies: [
        { proportion: 2n * 10n ** 17n, hookType: 'transfer' },
        { proportion: 8n * 10n ** 17n, hookType: 'linear-penalty' },
      ],
    });
    expect(extra).toContain(word(20n * WAD)); // 100 - 80
  });
});
