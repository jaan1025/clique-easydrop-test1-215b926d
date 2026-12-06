import { describe, expect, it, vi } from 'vitest';
import { type Address, type Hash } from 'viem';
import { resolveHookConsumed } from './hook-consumed';

const SHARE = 80n;
const ctxBase = {
  share: SHARE,
  claimAt: 1718000000n,
  configurationId: `0x${'11'.repeat(32)}` as Hash,
  hookContracts: {},
  publicClient: {} as never,
};

describe('resolveHookConsumed', () => {
  it('non-penalty hooks consume their full share (no chain read)', async () => {
    for (const t of [
      'transfer',
      'transfer-with-cap',
      'lock',
      'transfer-or-coin-flip',
    ] as const) {
      await expect(resolveHookConsumed(t, ctxBase)).resolves.toBe(SHARE);
    }
  });

  it('linear-penalty reads the window and computes getPenalty(share) locally', async () => {
    // Window [claimAt−5, claimAt+3]: rest=3, total=8 → 80 * 3 / 8 = 30 — the
    // same single-floor formula the on-chain getPenalty view runs.
    const readContract = vi
      .fn()
      .mockResolvedValue([ctxBase.claimAt - 5n, ctxBase.claimAt + 3n]);
    const consumed = await resolveHookConsumed('linear-penalty', {
      ...ctxBase,
      hookContracts: { linearPenalty: `0x${'ab'.repeat(20)}` as Address },
      publicClient: { readContract } as never,
    });
    expect(consumed).toBe(30n);
    expect(readContract).toHaveBeenCalledWith(
      expect.objectContaining({
        functionName: 'penaltyConfigs',
        args: [ctxBase.configurationId],
      }),
    );
  });

  it('linear-penalty throws when the hook address is missing (mirrors the Solana arm)', async () => {
    await expect(
      resolveHookConsumed('linear-penalty', { ...ctxBase, hookContracts: {} }),
    ).rejects.toThrow('linear-penalty hook address missing');
  });
});
