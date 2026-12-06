import { describe, expect, it, vi } from 'vitest';
import { hashMessage } from 'viem';
import {
  isEip1271MessageApproved,
  waitForEip1271MessageApproval,
} from './eip1271-message-approval';

const MAGIC = '0x1626ba7e';

type ReadContractArgs = {
  address: `0x${string}`;
  functionName: string;
  args: readonly [`0x${string}`, `0x${string}`];
};

const pc = (readContract: (args: ReadContractArgs) => Promise<unknown>) =>
  ({ readContract }) as unknown as import('viem').PublicClient;

const SAFE = '0x00000000000000000000000000000000000000af' as const;

const fastPoll = { activeInterval: 1, backgroundInterval: 1 };

describe('waitForEip1271MessageApproval', () => {
  it('resolves once isValidSignature returns the EIP-1271 magic value', async () => {
    let calls = 0;
    const client = pc(async () => {
      calls += 1;
      // Safe's CompatibilityFallbackHandler REVERTS while unapproved.
      if (calls < 3) throw new Error('Hash not approved');
      return MAGIC;
    });

    await waitForEip1271MessageApproval({
      publicClient: client,
      verifier: SAFE,
      message: 'hello world',
      pollOptions: fastPoll,
    });
    expect(calls).toBe(3);
  });

  it('passes the EIP-191 hashMessage of the raw message as dataHash, with empty signature', async () => {
    const seen: ReadContractArgs[] = [];
    const client = pc(async (args) => {
      seen.push(args);
      return MAGIC;
    });

    await waitForEip1271MessageApproval({
      publicClient: client,
      verifier: SAFE,
      message: 'known message',
      pollOptions: fastPoll,
    });

    expect(seen).toHaveLength(1);
    const call = seen[0]!;
    expect(call.address).toBe(SAFE);
    expect(call.functionName).toBe('isValidSignature');
    // Pinned literal: viem hashMessage('known message') — the EIP-191
    // personal-message hash, NOT the safeMessageHash. Guards both our input
    // wiring and viem drift.
    expect(call.args[0]).toBe(
      '0xbfca99d4b8fdad62823b4605130b695474a462eed2210e8f8b3d4a6ce9019d37',
    );
    expect(call.args[0]).toBe(hashMessage('known message'));
    expect(call.args[1]).toBe('0x');
  });

  it('keeps polling when the contract returns a non-magic value', async () => {
    let calls = 0;
    const client = pc(async () => {
      calls += 1;
      return calls < 2 ? '0xffffffff' : MAGIC;
    });

    await waitForEip1271MessageApproval({
      publicClient: client,
      verifier: SAFE,
      message: 'hello world',
      pollOptions: fastPoll,
    });
    expect(calls).toBe(2);
  });

  it('rejects when maxDuration elapses without approval', async () => {
    const client = pc(async () => {
      throw new Error('Hash not approved');
    });

    await expect(
      waitForEip1271MessageApproval({
        publicClient: client,
        verifier: SAFE,
        message: 'hello world',
        pollOptions: { ...fastPoll, maxDuration: 30 },
      }),
    ).rejects.toThrow(/timeout/i);
  });

  it('wraps the timeout with Safe-specific context, keeping the original as cause', async () => {
    const client = pc(async () => {
      throw new Error('Hash not approved');
    });

    const error = await waitForEip1271MessageApproval({
      publicClient: client,
      verifier: SAFE,
      message: 'hello world',
      pollOptions: { ...fastPoll, maxDuration: 30 },
    }).then(
      () => null,
      (e: unknown) => e as Error,
    );

    expect(error?.message).toMatch(/Safe message approval/);
    expect(error?.message).toMatch(/may still be pending/);
    expect((error?.cause as Error | undefined)?.message).toBe(
      'Client retry timeout exceeded',
    );
  });

  it('re-shapes the timeout to the exact pinned message (byte-identical)', async () => {
    const client = pc(async () => {
      throw new Error('Hash not approved');
    });

    const error = await waitForEip1271MessageApproval({
      publicClient: client,
      verifier: SAFE,
      message: 'hello world',
      pollOptions: { ...fastPoll, maxDuration: 30 },
    }).then(
      () => null,
      (e: unknown) => e as Error,
    );

    expect(error?.message).toBe(
      'Safe message approval was not detected on-chain within the timeout — the Safe transaction may still be pending',
    );
  });

  it('rejects without polling when the signal is already aborted', async () => {
    const readContract = vi.fn(async () => MAGIC);
    const controller = new AbortController();
    controller.abort();

    await expect(
      waitForEip1271MessageApproval({
        publicClient: pc(readContract),
        verifier: SAFE,
        message: 'hello world',
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/aborted/i);
    expect(readContract).not.toHaveBeenCalled();
  });
});

describe('isEip1271MessageApproved', () => {
  it('returns true on the EIP-1271 magic value', async () => {
    await expect(
      isEip1271MessageApproved({
        publicClient: pc(async () => MAGIC),
        verifier: SAFE,
        message: 'hello world',
      }),
    ).resolves.toBe(true);
  });

  it('returns false while the handler reverts (unapproved)', async () => {
    await expect(
      isEip1271MessageApproved({
        publicClient: pc(async () => {
          throw new Error('Hash not approved');
        }),
        verifier: SAFE,
        message: 'hello world',
      }),
    ).resolves.toBe(false);
  });

  it('returns false on a non-magic return value', async () => {
    await expect(
      isEip1271MessageApproved({
        publicClient: pc(async () => '0xffffffff'),
        verifier: SAFE,
        message: 'hello world',
      }),
    ).resolves.toBe(false);
  });
});
