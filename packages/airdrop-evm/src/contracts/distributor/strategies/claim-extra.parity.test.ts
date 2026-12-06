import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type Address,
  type Hash,
  concatHex,
  encodeAbiParameters,
  numberToHex,
} from 'viem';
import {
  buildEvmClaimExtra,
  resolveHookType,
  type HookType,
} from './claim-extra';
import { HOOK_STRATEGY_ENCODERS } from './hook-encoders';

/**
 * BEHAVIOR-PARITY characterization for the EVM claim `_extra` byte producer.
 *
 * The NEW `buildEvmClaimExtra` (chains-evm) replaces the LEGACY `buildClaimExtra`
 * from `main:packages/chains-evm/src/contracts/distributor/functions/hook-data.ts`.
 * The two MUST emit byte-identical `_extra` for the same inputs, because the
 * ACS-signed `extra` and the on-chain-verified `extra` must match or the claim's
 * co-signature fails. These tests pin the legacy algorithm against the new impl.
 *
 * Pin timestamps so `linear-penalty` `claimAt` is deterministic.
 */

const WAD = 10n ** 18n;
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

// ── A faithful re-implementation of the LEGACY hook-data.ts algorithm ──────────
// (copied verbatim in structure from main:.../hook-data.ts) so we can assert the
// new impl reproduces it byte-for-byte. The ONLY intentional divergence is the
// claimAt stamping site (legacy stamps PER strategy inside encodeStrategyData;
// new stamps ONCE at the top of buildEvmClaimExtra). With faked time both agree.
const legacyEncodeAmountData = (amount: bigint): Hash =>
  encodeAbiParameters([{ type: 'uint256' }], [amount]);
const legacyEncodePenaltyData = (amount: bigint, claimAt: bigint): Hash =>
  encodeAbiParameters(
    [{ type: 'uint256' }, { type: 'uint256' }],
    [amount, claimAt],
  );
const legacyEncodeCoinFlipData = (choice: bigint, amount: bigint): Hash =>
  encodeAbiParameters(
    [{ type: 'uint256' }, { type: 'uint256' }],
    [choice, amount],
  );
const legacyEncodeStrategyData = (
  hookType: HookType,
  amount: bigint,
  coinFlipChoice?: bigint,
): Hash => {
  switch (hookType) {
    case 'linear-penalty':
      return legacyEncodePenaltyData(amount, BigInt(Math.floor(Date.now() / 1000)));
    case 'transfer-or-coin-flip':
      return legacyEncodeCoinFlipData(coinFlipChoice ?? 0n, amount);
    default:
      return legacyEncodeAmountData(amount);
  }
};
const legacyBuildClaimExtra = (params: {
  configurationIndex: number;
  strategies: { proportion: bigint; hookType: HookType }[];
  fallbackHook: number;
  claimable: bigint;
  coinFlipChoice?: bigint;
}): Hash => {
  const { configurationIndex, strategies, fallbackHook, claimable, coinFlipChoice } =
    params;
  const items: Hash[] = [];
  let totalConsumed = 0n;
  for (let i = 0; i < strategies.length; i++) {
    if (i === fallbackHook) {
      items.push('0x' as Hash);
      continue;
    }
    const { hookType, proportion } = strategies[i]!;
    const hookAmount = (claimable * proportion) / WAD;
    totalConsumed += hookAmount;
    items.push(legacyEncodeStrategyData(hookType, hookAmount, coinFlipChoice));
  }
  if (fallbackHook < strategies.length) {
    const fallbackAmount = claimable - totalConsumed;
    const { hookType } = strategies[fallbackHook]!;
    items[fallbackHook] = legacyEncodeStrategyData(
      hookType,
      fallbackAmount,
      coinFlipChoice,
    );
  }
  const hookDataBytes = encodeAbiParameters([{ type: 'bytes[]' }], [items]);
  return concatHex([numberToHex(configurationIndex, { size: 1 }), hookDataBytes]);
};

describe('buildEvmClaimExtra — byte parity with legacy buildClaimExtra', () => {
  const cases: {
    name: string;
    args: Parameters<typeof buildEvmClaimExtra>[0];
  }[] = [
    {
      name: 'single transfer, fallback 0 (full WAD)',
      args: {
        configurationIndex: 0,
        strategies: [{ proportion: WAD, hookType: 'transfer' }],
        fallbackHook: 0,
        claimable: 1_000_000_000_000_000_000n,
      },
    },
    {
      name: 'two-way split, fallback receives the remainder',
      args: {
        configurationIndex: 2,
        strategies: [
          { proportion: WAD / 4n, hookType: 'transfer' },
          { proportion: (WAD * 3n) / 4n, hookType: 'lock' },
        ],
        fallbackHook: 1,
        claimable: 1_000_000_000_000_000_000n,
      },
    },
    {
      name: 'coin-flip with choice, fallback out of range',
      args: {
        configurationIndex: 0,
        strategies: [{ proportion: WAD, hookType: 'transfer-or-coin-flip' }],
        fallbackHook: 5,
        claimable: 777n,
        coinFlipChoice: 1n,
      },
    },
    {
      name: 'three strategies, lossy division leaves a remainder for fallback',
      args: {
        configurationIndex: 7,
        strategies: [
          { proportion: WAD / 3n, hookType: 'transfer' },
          { proportion: WAD / 3n, hookType: 'lock' },
          { proportion: WAD / 3n, hookType: 'transfer-with-cap' },
        ],
        fallbackHook: 2,
        claimable: 100n,
      },
    },
  ];

  for (const { name, args } of cases) {
    it(name, () => {
      expect(buildEvmClaimExtra(args)).toBe(legacyBuildClaimExtra(args));
    });
  }

  it('linear-penalty agrees under a fixed clock (single claimAt stamp)', () => {
    const args: Parameters<typeof buildEvmClaimExtra>[0] = {
      configurationIndex: 1,
      strategies: [{ proportion: WAD, hookType: 'linear-penalty' }],
      fallbackHook: 5,
      claimable: 500_000_000_000_000_000n,
    };
    withFixedTime(() => {
      expect(buildEvmClaimExtra(args)).toBe(legacyBuildClaimExtra(args));
    });
  });
});

describe('buildEvmClaimExtra — fallback remainder accounting', () => {
  it('the fallback item carries exactly claimable - sum(non-fallback)', () => {
    // configurationIndex byte (1) then ABI bytes[]: decoding is overkill; instead
    // assert the algorithm by reconstructing items from the legacy fold and check
    // the remainder routing matches.
    const args: Parameters<typeof buildEvmClaimExtra>[0] = {
      configurationIndex: 0,
      strategies: [
        { proportion: WAD / 2n, hookType: 'transfer' },
        { proportion: WAD / 2n, hookType: 'lock' },
      ],
      fallbackHook: 1,
      claimable: 1001n,
    };
    // non-fallback consumed = 1001 * (WAD/2) / WAD = 500; fallback gets 501.
    const consumed = (1001n * (WAD / 2n)) / WAD;
    const fallbackAmount = 1001n - consumed;
    expect(fallbackAmount).toBe(501n);
    // The fallback hook is 'lock' → amount-only. Its encoded word must equal 501.
    const fallbackWord = HOOK_STRATEGY_ENCODERS.lock.encode({
      amount: fallbackAmount,
    });
    expect(buildEvmClaimExtra(args)).toContain(fallbackWord.slice(2));
  });

  it('when fallbackHook >= strategies.length, no remainder is routed', () => {
    // All strategies consume their proportional share; nothing is added back.
    const out = buildEvmClaimExtra({
      configurationIndex: 0,
      strategies: [{ proportion: WAD, hookType: 'transfer' }],
      fallbackHook: 99,
      claimable: 1000n,
    });
    // full-WAD transfer of 1000 → amount word is 1000 (0x3e8).
    expect(out).toContain(
      HOOK_STRATEGY_ENCODERS.transfer.encode({ amount: 1000n }).slice(2),
    );
  });
});

describe('resolveHookType — match order + malformed-address guard (parity)', () => {
  const a = (n: number): Address =>
    `0x${n.toString(16).padStart(40, '0')}` as Address;

  const contracts = {
    linearPenalty: a(1),
    lock: a(2),
    transferOrCoinFlip: a(3),
    transferWithCap: a(4),
  };

  it('resolves each known hook address to its type', () => {
    expect(resolveHookType(a(1), contracts)).toBe('linear-penalty');
    expect(resolveHookType(a(2), contracts)).toBe('lock');
    expect(resolveHookType(a(3), contracts)).toBe('transfer-or-coin-flip');
    expect(resolveHookType(a(4), contracts)).toBe('transfer-with-cap');
  });

  it('an unknown address falls through to transfer', () => {
    expect(resolveHookType(a(9), contracts)).toBe('transfer');
  });

  it('missing entries in the address book are tolerated (no throw)', () => {
    expect(resolveHookType(a(2), { lock: a(2) })).toBe('lock');
    expect(resolveHookType(a(1), {})).toBe('transfer');
  });

  it('a malformed-but-truthy candidate does not crash (legacy .toLowerCase guard)', () => {
    // The guard `isAddress(candidate)` prevents isAddressEqual/getAddress from
    // throwing InvalidAddressError on garbage — parity with the legacy form.
    expect(
      resolveHookType(a(2), {
        linearPenalty: 'not-an-address' as Address,
        lock: a(2),
      }),
    ).toBe('lock');
  });

  it('checks in priority order: linearPenalty before lock before coinflip before cap', () => {
    // If two slots collide on the same address, the first checked wins.
    const collide = a(5);
    expect(
      resolveHookType(collide, {
        linearPenalty: collide,
        lock: collide,
        transferOrCoinFlip: collide,
        transferWithCap: collide,
      }),
    ).toBe('linear-penalty');
  });
});
