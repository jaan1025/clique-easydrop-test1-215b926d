import { describe, expect, it, vi } from 'vitest';
import { encodeEventTopics, erc20Abi, numberToHex } from 'viem';
import { getStreamRevocation } from './stream-revocation';

const LOCK = '0x6f2129707d90f1dd85bd3659d33e8645c3670075' as const;
const AUTHORITY = '0x3f89e1979a6b32956aa8e2bb5929524b50b022e9' as const;
const TOKEN = '0x1111111111111111111111111111111111111111' as const;
const REVOKE_TX =
  '0xcb555d6cd63f5bc9478da3ee6724b605630235b2dc44c0c206d6469a7d2dad0b' as const;

/** A real-shaped ERC20 Transfer log (topics + data) for receipt parsing. */
const transferLog = (from: `0x${string}`, value: bigint) => ({
  address: TOKEN,
  topics: encodeEventTopics({
    abi: erc20Abi,
    eventName: 'Transfer',
    args: { from, to: AUTHORITY },
  }),
  data: numberToHex(value, { size: 32 }),
});

describe('getStreamRevocation', () => {
  it('sums StreamClaimed amounts, reports revocation with block timestamp and the refunded remainder', async () => {
    const publicClient = {
      getLogs: vi.fn(async ({ event }: { event: { name: string } }) =>
        event.name === 'StreamRevoked'
          ? [
              {
                blockNumber: 11_183_090n,
                transactionHash: REVOKE_TX,
                args: { caller: AUTHORITY, streamId: 152n },
              },
            ]
          : [
              { args: { streamId: 152n, amount: 638_036_933_333_333n } },
              { args: { streamId: 152n, amount: 348_691_622_222_222n } },
            ],
      ),
      getBlock: vi.fn(async () => ({ timestamp: 1_751_400_000n })),
      getTransactionReceipt: vi.fn(async () => ({
        // An unrelated inbound transfer first — must be skipped (`from` ≠ lock).
        logs: [
          transferLog(AUTHORITY, 1n),
          transferLog(LOCK, 455_271_444_444_445n),
        ],
      })),
      // Non-archive RPC — the snapshot leg degrades; the Transfer parse carries.
      readContract: vi.fn(async () => {
        throw new Error('missing trie node');
      }),
    };
    const result = await getStreamRevocation(publicClient as never, {
      lock: LOCK,
      streamId: 152n,
    });
    expect(result).toEqual({
      revoked: true,
      claimedTotal: 986_728_555_555_555n,
      refundedAmount: 455_271_444_444_445n,
      revokedAt: 1_751_400_000,
      caller: AUTHORITY,
    });
    expect(publicClient.getTransactionReceipt).toHaveBeenCalledWith({
      hash: REVOKE_TX,
    });
    // Full-range, address+topic-filtered — both legs.
    for (const call of publicClient.getLogs.mock.calls) {
      expect(call[0]).toMatchObject({
        address: LOCK,
        fromBlock: 'earliest',
        toBlock: 'latest',
        args: { streamId: 152n },
      });
    }
  });

  it('reports not-revoked (full claim) without fetching a block', async () => {
    const publicClient = {
      getLogs: vi.fn(async ({ event }: { event: { name: string } }) =>
        event.name === 'StreamRevoked' ? [] : [{ args: { streamId: 7n, amount: 5n } }],
      ),
      getBlock: vi.fn(),
    };
    const result = await getStreamRevocation(publicClient as never, {
      lock: LOCK,
      streamId: 7n,
    });
    expect(result).toEqual({ revoked: false, claimedTotal: 5n });
    expect(publicClient.getBlock).not.toHaveBeenCalled();
  });

  /** streams(streamId) tuple at the pre-revoke block: amount=1000, claimed=600. */
  const streamsTuple = (amount: bigint, claimed: bigint) =>
    [LOCK, AUTHORITY, TOKEN, amount, claimed, 0n, 0n, 0n, 0n, 0n, 0n] as const;

  const revokedClient = (over: Record<string, unknown> = {}) => ({
    getLogs: vi.fn(async ({ event }: { event: { name: string } }) =>
      event.name === 'StreamRevoked'
        ? [
            {
              blockNumber: 11_183_090n,
              transactionHash: REVOKE_TX,
              args: { caller: AUTHORITY, streamId: 152n },
            },
          ]
        : [{ args: { streamId: 152n, amount: 600n } }],
    ),
    getBlock: vi.fn(async () => ({ timestamp: 1_751_400_000n })),
    // No token outflow in the receipt — the Transfer-parse leg yields nothing.
    getTransactionReceipt: vi.fn(async () => ({ logs: [] })),
    readContract: vi.fn(async () => streamsTuple(1000n, 600n)),
    ...over,
  });

  it('archive snapshot backfills the refund when the receipt carries no lock outflow', async () => {
    const publicClient = revokedClient();
    const result = await getStreamRevocation(publicClient as never, {
      lock: LOCK,
      streamId: 152n,
    });
    expect(result).toEqual({
      revoked: true,
      claimedTotal: 600n,
      // amountAtRevoke − claimedAtRevoke — exact, resolves the "zero remainder
      // vs unparseable receipt" ambiguity of the Transfer-parse leg.
      refundedAmount: 400n,
      amountAtRevoke: 1000n,
      claimedAtRevoke: 600n,
      revokedAt: 1_751_400_000,
      caller: AUTHORITY,
    });
    // Anchored one block BEFORE the revoke (the revoke block already has the
    // record deleted).
    expect(publicClient.readContract).toHaveBeenCalledWith(
      expect.objectContaining({
        address: LOCK,
        functionName: 'streams',
        args: [152n],
        blockNumber: 11_183_089n,
      }),
    );
  });

  it('degrades gracefully when the RPC has no archive state', async () => {
    const publicClient = revokedClient({
      readContract: vi.fn(async () => {
        throw new Error('missing trie node (non-archive node)');
      }),
    });
    const result = await getStreamRevocation(publicClient as never, {
      lock: LOCK,
      streamId: 152n,
    });
    expect(result).toEqual({
      revoked: true,
      claimedTotal: 600n,
      revokedAt: 1_751_400_000,
      caller: AUTHORITY,
    });
  });

  it('keeps the Transfer-parsed refund as primary and still exposes the snapshot', async () => {
    const publicClient = revokedClient({
      getTransactionReceipt: vi.fn(async () => ({
        logs: [transferLog(LOCK, 401n)],
      })),
    });
    const result = await getStreamRevocation(publicClient as never, {
      lock: LOCK,
      streamId: 152n,
    });
    expect(result).toMatchObject({
      // The observed on-chain effect wins over the derived figure.
      refundedAmount: 401n,
      amountAtRevoke: 1000n,
      claimedAtRevoke: 600n,
    });
  });
});
