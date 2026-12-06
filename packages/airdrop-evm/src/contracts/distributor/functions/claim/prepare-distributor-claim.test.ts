import { describe, expect, it, vi } from 'vitest';
import { type Address, type Hash } from 'viem';
import { prepareEvmDistributorClaim } from './prepare-distributor-claim';

/**
 * GOLDEN vectors for the end-to-end EVM claim `_extra` assembly. The bytes are
 * pinned against the seeded (verbatim-moved) implementation, so they characterize
 * the ORIGINAL portal + admin claim-leaf behavior; drift here breaks the ACS
 * co-signature. Mock surface mirrors `hook-consumed.test.ts` (a `readContract`
 * dispatched by `functionName`) plus a fixed `getBlock` timestamp.
 */

const WAD = 10n ** 18n;
const DISTRIBUTOR = `0x${'de'.repeat(20)}` as Address;
const ROOT = `0x${'a1'.repeat(32)}` as Hash;
const CONFIG_ID = `0x${'c0'.repeat(32)}` as Hash;
// Latest-block timestamp threaded as `claimAt` (NOT wall-clock). 1718000000 →
// 0x66669980, the tail word the penalty encoder stamps.
const CLAIM_AT = 1718000000n;

const LINEAR = `0x${'01'.repeat(20)}` as Address;
const LOCK = `0x${'02'.repeat(20)}` as Address;
const CAP = `0x${'04'.repeat(20)}` as Address;
const UNKNOWN = `0x${'09'.repeat(20)}` as Address; // → 'transfer'

const HOOKS = {
  linearPenalty: LINEAR,
  lock: LOCK,
  transferOrCoinFlip: `0x${'03'.repeat(20)}` as Address,
  transferWithCap: CAP,
};

type Strategy = { proportion: bigint; hook: Address };

/**
 * A `PublicClient` test double. `readContract` dispatches on `functionName`:
 * `configurationIdAt` → CONFIG_ID, `getBatchConfiguration` → the strategy set,
 * `penaltyConfigs` → the supplied [begin, end] window (the linear-penalty
 * consumption is computed locally from it via the base contract-mirror).
 */
const makeClient = (opts: {
  strategies: readonly Strategy[];
  fallbackHook: bigint;
  penaltyWindow?: [bigint, bigint];
  timestamp?: bigint;
  penaltyThrows?: boolean;
}) => {
  const readContract = vi.fn(
    async ({ functionName }: { functionName: string }) => {
      if (functionName === 'configurationIdAt') return CONFIG_ID;
      if (functionName === 'getBatchConfiguration')
        return { strategies: opts.strategies, fallbackHook: opts.fallbackHook };
      if (functionName === 'penaltyConfigs') {
        if (opts.penaltyThrows) throw new Error('penalty read reverted');
        return opts.penaltyWindow ?? [0n, 0n];
      }
      throw new Error(`unexpected read: ${functionName}`);
    },
  );
  const getBlock = vi.fn(async () => ({ timestamp: opts.timestamp ?? CLAIM_AT }));
  return {
    client: { readContract, getBlock } as never,
    readContract,
    getBlock,
  };
};

describe('prepareEvmDistributorClaim — golden byte vectors', () => {
  it('transfer-only strategy set (full WAD, fallback out of range)', async () => {
    const { client } = makeClient({
      strategies: [{ proportion: WAD, hook: UNKNOWN }],
      fallbackHook: 5n,
    });
    const { extra } = await prepareEvmDistributorClaim(client, {
      distributor: DISTRIBUTOR,
      root: ROOT,
      claimable: WAD,
      hookContracts: HOOKS,
    });
    expect(extra).toBe(
      '0x0000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000de0b6b3a7640000',
    );
  });

  it('lock strategy with proportional split, fallback gets remainder', async () => {
    const { client } = makeClient({
      strategies: [
        { proportion: WAD / 4n, hook: UNKNOWN },
        { proportion: (WAD * 3n) / 4n, hook: LOCK },
      ],
      fallbackHook: 0n,
    });
    const { extra } = await prepareEvmDistributorClaim(client, {
      distributor: DISTRIBUTOR,
      root: ROOT,
      claimable: WAD,
      hookContracts: HOOKS,
    });
    expect(extra).toBe(
      '0x000000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000000080000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000003782dace9d9000000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000a688906bd8b0000',
    );
  });

  it('penalty strategy: fallback sized by getPenalty consumed, penalty encodes full share + claimAt', async () => {
    const { client, readContract } = makeClient({
      strategies: [
        { proportion: 2n * 10n ** 17n, hook: UNKNOWN }, // 20% transfer, fallback
        { proportion: 8n * 10n ** 17n, hook: LINEAR }, // 80% linear-penalty
      ],
      fallbackHook: 0n,
      // Window [CLAIM_AT−5, CLAIM_AT+3]: rest=3, total=8 → 80e18 * 3/8 = 30e18,
      // the same consumed the on-chain getPenalty(80e18) view returned before.
      penaltyWindow: [CLAIM_AT - 5n, CLAIM_AT + 3n],
    });
    const { extra } = await prepareEvmDistributorClaim(client, {
      distributor: DISTRIBUTOR,
      root: ROOT,
      claimable: 100n * WAD,
      hookContracts: HOOKS,
    });
    expect(extra).toBe(
      '0x0000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000004000000000000000000000000000000000000000000000000000000000000000800000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000003cb71f51fc55800000000000000000000000000000000000000000000000000000000000000000040000000000000000000000000000000000000000000000004563918244f4000000000000000000000000000000000000000000000000000000000000066669980',
    );
    // The penalty WINDOW was read from chain for the SAME configurationId the
    // claim signs; the consumed slice is then the base contract-mirror's
    // single-floor `share * rest / total` (bit-identical to getPenalty).
    expect(readContract).toHaveBeenCalledWith(
      expect.objectContaining({
        functionName: 'penaltyConfigs',
        args: [CONFIG_ID],
      }),
    );
  });

  it('multi-strategy with in-range fallback (lossy division → remainder routed)', async () => {
    const { client } = makeClient({
      strategies: [
        { proportion: WAD / 3n, hook: UNKNOWN },
        { proportion: WAD / 3n, hook: LOCK },
        { proportion: WAD / 3n, hook: CAP },
      ],
      fallbackHook: 2n,
    });
    const { extra } = await prepareEvmDistributorClaim(client, {
      distributor: DISTRIBUTOR,
      root: ROOT,
      claimable: 100n,
      hookContracts: HOOKS,
    });
    expect(extra).toBe(
      '0x0000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000003000000000000000000000000000000000000000000000000000000000000006000000000000000000000000000000000000000000000000000000000000000a000000000000000000000000000000000000000000000000000000000000000e0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000210000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000002100000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000022',
    );
  });
});

describe('prepareEvmDistributorClaim — claimAt sourcing', () => {
  it('stamps claimAt from getBlock (chain time), not the wall clock', async () => {
    const BLOCK_TS = 1_700_000_042n; // → 0x6553f82a
    const { client, getBlock } = makeClient({
      strategies: [{ proportion: WAD, hook: LINEAR }], // penalty stamps claimAt in bytes
      fallbackHook: 5n,
      penaltyWindow: [0n, 0n], // unset window → zero penalty at any claimAt
      timestamp: BLOCK_TS,
    });
    const { extra } = await prepareEvmDistributorClaim(client, {
      distributor: DISTRIBUTOR,
      root: ROOT,
      claimable: WAD,
      hookContracts: HOOKS,
    });
    expect(getBlock).toHaveBeenCalledTimes(1);
    // The block timestamp — NOT Date.now() — is the trailing penalty word.
    expect(extra.endsWith(BLOCK_TS.toString(16).padStart(64, '0'))).toBe(true);
  });
});

describe('prepareEvmDistributorClaim — error propagation', () => {
  it('a rejection inside the per-strategy Promise.all propagates (no swallow)', async () => {
    const { client } = makeClient({
      strategies: [
        { proportion: 5n * 10n ** 17n, hook: UNKNOWN },
        { proportion: 5n * 10n ** 17n, hook: LINEAR }, // penalty read throws
      ],
      fallbackHook: 5n,
      penaltyThrows: true,
    });
    await expect(
      prepareEvmDistributorClaim(client, {
        distributor: DISTRIBUTOR,
        root: ROOT,
        claimable: WAD,
        hookContracts: HOOKS,
      }),
    ).rejects.toThrow('penalty read reverted');
  });
});
