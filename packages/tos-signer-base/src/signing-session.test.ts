import { describe, expect, it, vi } from 'vitest';
import { createSigningSession } from './signing-session';
import type { TermsSigningRequest } from './types';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const setup = () => {
  const entries = new Map<string, string>();
  const cache = {
    getItem: (key: string) => entries.get(key),
    setItem: vi.fn((key: string, signature: string) => {
      entries.set(key, signature);
    }),
  };
  const session = createSigningSession(cache);
  const sign = vi.fn(async () => 'signature');
  const request = (): TermsSigningRequest => ({
    terms: {
      scope: 'acs:app:deployment',
      content: 'Terms',
      message: 'Accept terms: wallet',
    },
    signer: { account: 'wallet', network: 'eip155:1', sign },
  });
  return { session, entries, cache, sign, request };
};
const activeId = (session: ReturnType<typeof createSigningSession>) => {
  const state = session.getSnapshot();
  if (state.phase === 'idle') throw new Error('Expected active dialog');
  return state.requestId;
};
const waitForPhase = async (
  session: ReturnType<typeof createSigningSession>,
  phase: string,
) => {
  await vi.waitFor(() => expect(session.getSnapshot().phase).toBe(phase));
};

describe('terms signing session', () => {
  it('waits for consent, signs once, caches and returns without another prompt', async () => {
    const { session, request, sign, cache } = setup();
    const first = session.ensureSigned(request());
    await waitForPhase(session, 'prompting');
    expect(sign).not.toHaveBeenCalled();
    const id = activeId(session);
    session.confirm(id);
    session.confirm(id);
    await expect(first).resolves.toBe('signature');
    expect(sign).toHaveBeenCalledTimes(1);
    expect(cache.setItem).toHaveBeenCalledTimes(1);
    expect(cache.setItem.mock.calls[0]![0]).toMatch(
      /^clique:tos-signature:acs:app:deployment:eip155:1:wallet:[0-9a-f]{8}$/,
    );
    await expect(session.ensureSigned(request())).resolves.toBe('signature');
    expect(sign).toHaveBeenCalledTimes(1);
    expect(session.getSnapshot()).toEqual({ phase: 'idle' });
  });

  it.each(['scope', 'message', 'account', 'network'] as const)(
    'isolates signatures by %s and reuses each original entry',
    async field => {
      const { session, request, sign, entries } = setup();
      const first = { ...request(), skipDialog: true };
      const second = { ...request(), skipDialog: true };
      if (field === 'scope' || field === 'message')
        second.terms[field] += ':other';
      else second.signer[field] += ':other';
      await session.ensureSigned(first);
      await session.ensureSigned(second);
      await session.ensureSigned(first);
      await session.ensureSigned(second);
      expect(sign).toHaveBeenCalledTimes(2);
      expect(entries.size).toBe(2);
    },
  );

  it('preserves case-sensitive accounts and treats Safe 0x as a cached signature', async () => {
    const { session, request, sign } = setup();
    sign.mockResolvedValue('0x');
    const a = { ...request(), skipDialog: true };
    a.signer.account = 'SolanaAccount';
    a.signer.network = 'solana:mainnet';
    await expect(session.ensureSigned(a)).resolves.toBe('0x');
    await expect(session.ensureSigned(a)).resolves.toBe('0x');
    a.signer.account = 'solanaaccount';
    await session.ensureSigned(a);
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it('snapshots content, identity and signer before asynchronous work', async () => {
    const { session, request, sign } = setup();
    const input = request();
    const original = request();
    const first = session.ensureSigned(input);
    input.terms.message = 'Changed';
    input.terms.scope = 'other';
    input.signer.account = 'other';
    input.signer.sign = vi.fn(async () => 'wrong');
    await waitForPhase(session, 'prompting');
    session.confirm(activeId(session));
    await first;
    expect(sign).toHaveBeenCalledWith(
      original.terms.message,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    await expect(session.ensureSigned(original)).resolves.toBe('signature');
    expect(sign).toHaveBeenCalledTimes(1);
  });

  it('rejects concurrent requests during preparation, consent and signing', async () => {
    const { session, request, sign } = setup();
    const wallet = deferred<string>();
    sign.mockReturnValue(wallet.promise);
    const first = session.ensureSigned(request());
    await expect(session.ensureSigned(request())).rejects.toThrow(
      'in progress',
    );
    await waitForPhase(session, 'prompting');
    await expect(session.ensureSigned(request())).rejects.toThrow(
      'in progress',
    );
    session.confirm(activeId(session));
    await waitForPhase(session, 'signing');
    await expect(session.ensureSigned(request())).rejects.toThrow(
      'in progress',
    );
    wallet.resolve('signed');
    await expect(first).resolves.toBe('signed');
  });

  it('cancels consent without invoking the wallet and permits retry', async () => {
    const { session, request, sign, entries } = setup();
    const first = session.ensureSigned(request());
    const rejected = expect(first).rejects.toThrow('User canceled');
    await waitForPhase(session, 'prompting');
    const id = activeId(session);
    session.cancel(id);
    session.confirm(id);
    await rejected;
    expect(sign).not.toHaveBeenCalled();
    expect(entries.size).toBe(0);
    await expect(
      session.ensureSigned({ ...request(), skipDialog: true }),
    ).resolves.toBe('signature');
  });

  it('aborts signing immediately, ignores late results and stale dialog callbacks', async () => {
    const { session, request, entries } = setup();
    const wallet = deferred<string>();
    let signal!: AbortSignal;
    const first = session.ensureSigned({
      ...request(),
      skipDialog: true,
      signer: {
        ...request().signer,
        sign: vi.fn((_message, options) => {
          signal = options.signal;
          return wallet.promise;
        }),
      },
    });
    const rejected = expect(first).rejects.toThrow('User canceled');
    await waitForPhase(session, 'signing');
    const oldId = activeId(session);
    session.cancel(oldId);
    await rejected;
    expect(signal.aborted).toBe(true);
    const next = session.ensureSigned(request());
    await waitForPhase(session, 'prompting');
    session.cancel(oldId);
    session.confirm(oldId);
    wallet.resolve('late-signature');
    await wallet.promise;
    await Promise.resolve();
    expect(session.getSnapshot().phase).toBe('prompting');
    expect(entries.size).toBe(0);
    session.confirm(activeId(session));
    await expect(next).resolves.toBe('signature');
    expect([...entries.values()]).toEqual(['signature']);
  });

  it.each(['preparation', 'prompting', 'signing'])(
    'settles on unmount during %s',
    async phase => {
      const { session, request, entries, sign } = setup();
      const wallet = deferred<string>();
      sign.mockReturnValue(wallet.promise);
      const first = session.ensureSigned({
        ...request(),
        skipDialog: phase === 'signing',
      });
      const rejected = expect(first).rejects.toThrow('unmounted');
      if (phase !== 'preparation') await waitForPhase(session, phase);
      session.unmount();
      await rejected;
      wallet.resolve('late');
      await wallet.promise;
      await Promise.resolve();
      expect(entries.size).toBe(0);
      await expect(session.ensureSigned(request())).rejects.toThrow(
        'not mounted',
      );
      session.mount();
      sign.mockResolvedValue('retry');
      await expect(
        session.ensureSigned({ ...request(), skipDialog: true }),
      ).resolves.toBe('retry');
    },
  );

  it('releases failed signing without caching and allows retry', async () => {
    const { session, request, sign, entries } = setup();
    sign.mockRejectedValueOnce(new Error('Wallet changed'));
    await expect(
      session.ensureSigned({ ...request(), skipDialog: true }),
    ).rejects.toThrow('Wallet changed');
    expect(entries.size).toBe(0);
    await expect(
      session.ensureSigned({ ...request(), skipDialog: true }),
    ).resolves.toBe('signature');
  });

  it('keeps separate provider sessions independent', async () => {
    const a = setup();
    const b = setup();
    const first = a.session.ensureSigned(a.request());
    const second = b.session.ensureSigned(b.request());
    const rejected = expect(first).rejects.toThrow('User canceled');
    await waitForPhase(a.session, 'prompting');
    await waitForPhase(b.session, 'prompting');
    a.session.cancel(activeId(a.session));
    b.session.confirm(activeId(b.session));
    await rejected;
    await expect(second).resolves.toBe('signature');
    expect(a.entries.size).toBe(0);
    expect(b.entries.size).toBe(1);
  });
});
