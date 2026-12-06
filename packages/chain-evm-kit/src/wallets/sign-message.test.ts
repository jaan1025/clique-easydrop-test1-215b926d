import { describe, expect, it, vi } from 'vitest';
import { signMessage } from './sign-message';

const MAGIC = '0x1626ba7e';
const ACCOUNT = '0x00000000000000000000000000000000000000af' as const;
const MESSAGE = 'clique tos v1';

const fastPoll = { activeInterval: 1, backgroundInterval: 1 };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Stub PublicClient dispatching on functionName: getThreshold = wallet-kind
 * probe, isValidSignature = the EIP-1271 poll. */
const pc = (handlers: {
  getThreshold: () => Promise<unknown>;
  isValidSignature?: () => Promise<unknown>;
}) =>
  ({
    readContract: async (args: { functionName: string }) => {
      if (args.functionName === 'getThreshold') return handlers.getThreshold();
      if (args.functionName === 'isValidSignature') {
        if (!handlers.isValidSignature) {
          throw new Error('unexpected isValidSignature call');
        }
        return handlers.isValidSignature();
      }
      throw new Error(`unexpected call: ${args.functionName}`);
    },
  }) as unknown as import('viem').PublicClient;

const eoaClient = (handlers?: { isValidSignature?: () => Promise<unknown> }) =>
  pc({
    getThreshold: async () => {
      throw new Error('revert: not a contract');
    },
    ...handlers,
  });

const safeClient = (isValidSignature?: () => Promise<unknown>) =>
  pc({ getThreshold: async () => 2n, isValidSignature });

describe('signMessage', () => {
  it('eoa: delegates to the sign capability and never touches EIP-1271', async () => {
    const isValidSignature = vi.fn(async () => MAGIC);
    const rawSignMessage = vi.fn(async () => '0x5169' as const);

    const result = await signMessage({
      account: ACCOUNT,
      message: MESSAGE,
      publicClient: eoaClient({ isValidSignature }),
      signMessage: rawSignMessage,
    });

    expect(result).toEqual({ signature: '0x5169', kind: 'eoa' });
    expect(rawSignMessage).toHaveBeenCalledWith(MESSAGE);
    expect(isValidSignature).not.toHaveBeenCalled();
  });

  it('eoa: rejects a wallet resolving the empty 0x signature (poisoned-cache guard)', async () => {
    // A misclassified Safe (transient RPC failure on the kind probe) lands in
    // the eoa arm; echoing its '0x' back would poison the ToS signature cache.
    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: eoaClient(),
        signMessage: async () => '0x' as const,
      }),
    ).rejects.toThrow(/empty signature/i);
  });

  it('eoa: rejects a wallet resolving an empty string', async () => {
    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: eoaClient(),
        signMessage: async () => '' as `0x${string}`,
      }),
    ).rejects.toThrow(/empty signature/i);
  });

  it('eoa: a pre-aborted signal rejects before the kind probe or the wallet prompt', async () => {
    const getThreshold = vi.fn(async () => {
      throw new Error('revert: not a contract');
    });
    const rawSignMessage = vi.fn(async () => '0x5169' as const);
    const controller = new AbortController();
    controller.abort();

    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: pc({ getThreshold }),
        signMessage: rawSignMessage,
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/^aborted$/);
    expect(getThreshold).not.toHaveBeenCalled();
    expect(rawSignMessage).not.toHaveBeenCalled();
  });

  it('eoa: a signature resolving after abort is rejected, never returned', async () => {
    // The wallet popup cannot be canceled — the user cancels the request, then
    // approves the (still-open) prompt anyway. Mirrors the Solana leaves.
    const controller = new AbortController();

    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: eoaClient(),
        signMessage: async () => {
          controller.abort();
          return '0x5169' as const;
        },
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/^aborted$/);
  });

  it('eoa: the empty-signature rejection carries the exact pinned message', async () => {
    // Byte-pin the runtime string (the branch above asserts it only by regex).
    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: eoaClient(),
        signMessage: async () => '0x' as const,
      }),
    ).rejects.toThrow('Wallet returned an empty signature');
  });

  it('eoa: an abort landing during the kind probe rejects at the arm, before the wallet prompt', async () => {
    // Distinct from the pre-detect short-circuit: the signal is still live when
    // the dispatcher's pre-detect check runs, and only trips during detection —
    // so the eoa arm's own pre-prompt `assertNotAborted` is what rejects.
    const controller = new AbortController();
    const rawSignMessage = vi.fn(async () => '0x5169' as const);

    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: pc({
          getThreshold: async () => {
            controller.abort();
            throw new Error('revert: not a contract');
          },
        }),
        signMessage: rawSignMessage,
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/^aborted$/);
    expect(rawSignMessage).not.toHaveBeenCalled();
  });

  it('safe: resolves 0x via the on-chain poll while the wallet request hangs forever', async () => {
    const rawSignMessage = vi.fn(() => new Promise<`0x${string}`>(() => {}));
    let polls = 0;

    const result = await signMessage({
      account: ACCOUNT,
      message: MESSAGE,
      publicClient: safeClient(async () => {
        polls += 1;
        // Miss the pre-prompt probe once so the wallet prompt actually fires.
        if (polls < 2) throw new Error('Hash not approved');
        return MAGIC;
      }),
      signMessage: rawSignMessage,
      pollOptions: fastPoll,
    });

    expect(result).toEqual({ signature: '0x', kind: 'safe' });
    expect(rawSignMessage).toHaveBeenCalledWith(MESSAGE);
  });

  it('safe: an already-approved message resolves instantly without firing a wallet prompt', async () => {
    const isValidSignature = vi.fn(async () => MAGIC);
    const rawSignMessage = vi.fn(async () => '0xdeadbeef' as const);

    const result = await signMessage({
      account: ACCOUNT,
      message: MESSAGE,
      publicClient: safeClient(isValidSignature),
      signMessage: rawSignMessage,
      pollOptions: fastPoll,
    });

    expect(result).toEqual({ signature: '0x', kind: 'safe' });
    expect(rawSignMessage).not.toHaveBeenCalled();
    expect(isValidSignature).toHaveBeenCalledTimes(1);
  });

  it('safe: an abort landing during the pre-prompt probe rejects before the wallet prompt fires', async () => {
    // The probe (isEip1271MessageApproved) runs and returns false, but the caller
    // aborted while it was in flight — the post-probe `assertNotAborted` rejects,
    // so no wallet prompt is left dangling.
    const controller = new AbortController();
    const rawSignMessage = vi.fn(() => new Promise<`0x${string}`>(() => {}));

    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: safeClient(async () => {
          controller.abort();
          throw new Error('Hash not approved');
        }),
        signMessage: rawSignMessage,
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/^aborted$/);
    expect(rawSignMessage).not.toHaveBeenCalled();
  });

  it('safe: a pre-aborted caller signal rejects before probing or prompting', async () => {
    const isValidSignature = vi.fn(async () => MAGIC);
    const rawSignMessage = vi.fn(async () => '0xdeadbeef' as const);
    const controller = new AbortController();
    controller.abort();

    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: safeClient(isValidSignature),
        signMessage: rawSignMessage,
        pollOptions: { ...fastPoll, signal: controller.signal },
      }),
    ).rejects.toThrow(/aborted/i);
    expect(rawSignMessage).not.toHaveBeenCalled();
    expect(isValidSignature).not.toHaveBeenCalled();
  });

  it('safe: attaches no listener bookkeeping to the caller signal, and a post-completion abort is a no-op', async () => {
    // The caller signal composes in via AbortSignal.any (spec-managed linkage)
    // — no hand-rolled addEventListener on the long-lived shared signal, so
    // there is nothing to forget to detach.
    const onUnhandled = vi.fn();
    process.on('unhandledRejection', onUnhandled);
    try {
      const controller = new AbortController();
      const addSpy = vi.spyOn(controller.signal, 'addEventListener');

      const result = await signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: safeClient(async () => MAGIC),
        signMessage: () => new Promise(() => {}),
        pollOptions: { ...fastPoll, signal: controller.signal },
      });
      expect(result).toEqual({ signature: '0x', kind: 'safe' });
      expect(
        addSpy.mock.calls.filter(([type]) => type === 'abort'),
      ).toHaveLength(0);

      controller.abort();
      await sleep(10);
      expect(onUnhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('safe: a rejected wallet request (cancel / WC-expiry) surfaces — fails the flow fast, no unhandled-reject', async () => {
    const onUnhandled = vi.fn();
    process.on('unhandledRejection', onUnhandled);
    try {
      await expect(
        signMessage({
          account: ACCOUNT,
          message: MESSAGE,
          // Never approves on-chain — only the wallet rejection can settle this.
          publicClient: safeClient(async () => {
            throw new Error('Hash not approved');
          }),
          signMessage: async () => {
            throw new Error('User rejected the request');
          },
          pollOptions: fastPoll,
        }),
      ).rejects.toThrow('User rejected the request');
      // The losing poll's abort rejection must not surface as unhandled.
      await sleep(10);
      expect(onUnhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('safe: a wallet resolving 0x is ignored — validity must come from the poll', async () => {
    let polls = 0;
    const result = await signMessage({
      account: ACCOUNT,
      message: MESSAGE,
      publicClient: safeClient(async () => {
        polls += 1;
        if (polls < 2) throw new Error('Hash not approved');
        return MAGIC;
      }),
      signMessage: async () => '0x' as const,
      pollOptions: fastPoll,
    });

    expect(result).toEqual({ signature: '0x', kind: 'safe' });
    expect(polls).toBe(2);
  });

  it('safe: a real wallet signature wins the race and stops the poll', async () => {
    let polls = 0;
    const result = await signMessage({
      account: ACCOUNT,
      message: MESSAGE,
      publicClient: safeClient(async () => {
        polls += 1;
        throw new Error('Hash not approved');
      }),
      // Off-chain Safe signing reached threshold: the wallet returns a real
      // (EIP-1271-verifiable) signature blob.
      signMessage: async () => '0xdeadbeef' as const,
      pollOptions: fastPoll,
    });

    expect(result).toEqual({ signature: '0xdeadbeef', kind: 'safe' });
    const pollsAtResolve = polls;
    await sleep(25);
    expect(polls).toBe(pollsAtResolve);
  });

  it('safe: rejects when the poll times out and the wallet never answers', async () => {
    await expect(
      signMessage({
        account: ACCOUNT,
        message: MESSAGE,
        publicClient: safeClient(async () => {
          throw new Error('Hash not approved');
        }),
        signMessage: () => new Promise(() => {}),
        pollOptions: { ...fastPoll, maxDuration: 30 },
      }),
    ).rejects.toThrow(/timeout/i);
  });

  it('safe: a caller-provided abort signal cancels the flow', async () => {
    const controller = new AbortController();
    const pending = signMessage({
      account: ACCOUNT,
      message: MESSAGE,
      publicClient: safeClient(async () => {
        throw new Error('Hash not approved');
      }),
      signMessage: () => new Promise(() => {}),
      pollOptions: { ...fastPoll, signal: controller.signal },
    });

    await sleep(5);
    controller.abort();
    await expect(pending).rejects.toThrow(/aborted/i);
  });
});
