import { describe, expect, it, vi } from 'vitest';
import { safeSend } from './send';

// Characterization tests for `safeSend`. The load-bearing invariant is the
// ORDERING: `publicClient.getBlockNumber()` must be read strictly BEFORE the
// wallet write, so the Safe event watcher gets a tight `fromBlock` lower bound
// that provably precedes the broadcast. We record call order via a shared array.

const ACCOUNT = '0xSafe000000000000000000000000000000000000' as `0x${string}`;
const SUBMITTED_HASH = '0xdeadbeef' as `0x${string}`;

const blockClient = (
  getBlockNumber: ReturnType<typeof vi.fn>,
) => ({ getBlockNumber }) as unknown as import('viem').PublicClient;

describe('safeSend', () => {
  it('reads fromBlock BEFORE writing, and returns a safe handle carrying it', async () => {
    const order: string[] = [];
    const getBlockNumber = vi.fn(async () => {
      order.push('getBlockNumber');
      return 123n;
    });
    const write = vi.fn(async () => {
      order.push('write');
      return SUBMITTED_HASH;
    });

    const handle = await safeSend(write, ACCOUNT, blockClient(getBlockNumber));

    // Ordering contract: block read strictly precedes the write.
    expect(order).toEqual(['getBlockNumber', 'write']);
    expect(handle).toEqual({
      kind: 'safe',
      submittedHash: SUBMITTED_HASH,
      account: ACCOUNT,
      fromBlock: 123n, // the captured pre-write block number
    });
  });

  it('captures fromBlock even if the block advances after send (snapshot semantics)', async () => {
    let block = 500n;
    const getBlockNumber = vi.fn(async () => block);
    const write = vi.fn(async () => {
      // Simulate the chain advancing during broadcast — must NOT affect fromBlock.
      block = 999n;
      return SUBMITTED_HASH;
    });

    const handle = await safeSend(write, ACCOUNT, blockClient(getBlockNumber));

    expect(handle.fromBlock).toBe(500n);
    expect(getBlockNumber).toHaveBeenCalledTimes(1);
  });

  it('propagates a write error (no errorAbis → original error unchanged)', async () => {
    const getBlockNumber = vi.fn(async () => 1n);
    const write = vi.fn(async () => {
      throw new Error('user rejected');
    });

    await expect(
      safeSend(write, ACCOUNT, blockClient(getBlockNumber)),
    ).rejects.toThrow('user rejected');
    // The block was still read (ordering holds even on the failure path).
    expect(getBlockNumber).toHaveBeenCalledTimes(1);
  });
});
