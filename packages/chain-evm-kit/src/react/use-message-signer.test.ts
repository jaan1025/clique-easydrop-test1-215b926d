import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  account: {
    address: '0xAbC',
    connector: { uid: 'wallet-1' },
    isConnected: true,
    chainId: 1,
  },
  listeners: new Set<() => void>(),
  switchChain: vi.fn(),
  getClient: vi.fn(),
  rawSign: vi.fn(),
  smartSign: vi.fn(),
  publicClient: {},
}));
vi.mock('react', () => ({ useMemo: (fn: () => unknown) => fn() }));
vi.mock('wagmi', () => ({
  useAccount: () => mocks.account,
  useConfig: () => ({
    subscribe: (_: unknown, callback: () => void) => {
      mocks.listeners.add(callback);
      return () => mocks.listeners.delete(callback);
    },
  }),
}));
vi.mock('wagmi/actions', () => ({
  getAccount: () => mocks.account,
  getPublicClient: () => mocks.publicClient,
  getConnectorClient: mocks.getClient,
}));
vi.mock('viem/actions', () => ({ signMessage: mocks.rawSign }));
vi.mock('../wallets', () => ({ signMessage: mocks.smartSign }));
vi.mock('./wallet/use-ensure-chain-switched', () => ({
  useEnsureChainSwitched: () => ({ ensureChainSwitched: mocks.switchChain }),
}));
import { useMessageSigner } from './use-message-signer';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listeners.clear();
  mocks.account = {
    address: '0xAbC',
    connector: { uid: 'wallet-1' },
    isConnected: true,
    chainId: 1,
  };
  mocks.switchChain.mockResolvedValue(undefined);
  mocks.getClient.mockResolvedValue({});
  mocks.rawSign.mockResolvedValue('0xsigned');
  mocks.smartSign.mockImplementation(async args => ({
    signature: await args.signMessage(args.message),
  }));
});
const options = () => ({ signal: new AbortController().signal });

describe('EVM message signer', () => {
  it('returns no signer while disconnected', () => {
    mocks.account.isConnected = false;
    expect(useMessageSigner({ chainId: 1 })).toBeUndefined();
  });
  it('normalizes the account and binds the SDK client to the request', async () => {
    const signer = useMessageSigner({ chainId: 1 })!;
    expect(signer.account).toBe('0xabc');
    expect(signer.network).toBe('eip155:1');
    await expect(signer.sign('message', options())).resolves.toBe('0xsigned');
    expect(mocks.getClient).toHaveBeenCalledWith(expect.anything(), {
      account: '0xabc',
      chainId: 1,
      connector: mocks.account.connector,
    });
    expect(mocks.rawSign).toHaveBeenCalledWith(
      {},
      { account: '0xabc', message: 'message' },
    );
    expect(mocks.listeners.size).toBe(0);
  });
  it('rejects an account change during chain switching before prompting', async () => {
    mocks.switchChain.mockImplementation(async () => {
      mocks.account.address = '0xdef';
    });
    await expect(
      useMessageSigner({ chainId: 1 })!.sign('message', options()),
    ).rejects.toThrow('changed');
    expect(mocks.smartSign).not.toHaveBeenCalled();
  });
  it('rejects a connector change while acquiring the client', async () => {
    mocks.getClient.mockImplementation(async () => {
      mocks.account.connector = { uid: 'wallet-2' };
      return {};
    });
    await expect(
      useMessageSigner({ chainId: 1 })!.sign('message', options()),
    ).rejects.toThrow('changed');
    expect(mocks.rawSign).not.toHaveBeenCalled();
  });
  it('preserves an on-chain Safe approval result', async () => {
    mocks.smartSign.mockResolvedValue({ signature: '0x', kind: 'safe' });
    await expect(
      useMessageSigner({ chainId: 1 })!.sign('message', options()),
    ).resolves.toBe('0x');
  });
  it('aborts the Safe poll when the connected wallet changes', async () => {
    mocks.smartSign.mockImplementation(
      ({ pollOptions: { signal } }) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), {
            once: true,
          });
          mocks.account.connector = { uid: 'wallet-2' };
          mocks.listeners.forEach(listener => listener());
        }),
    );
    await expect(
      useMessageSigner({ chainId: 1 })!.sign('message', options()),
    ).rejects.toThrow('changed');
  });
  it.each(['switch', 'sign'])(
    'releases subscriptions when canceled during a stuck %s',
    async stage => {
      const controller = new AbortController();
      let finish!: () => void;
      const stuck = new Promise<void>(resolve => {
        finish = resolve;
      });
      if (stage === 'switch') mocks.switchChain.mockReturnValue(stuck);
      else
        mocks.rawSign.mockImplementation(async () => {
          await stuck;
          return '0xlate';
        });
      const pending = useMessageSigner({ chainId: 1 })!.sign('message', {
        signal: controller.signal,
      });
      const rejected = expect(pending).rejects.toThrow('User canceled');
      if (stage === 'sign')
        await vi.waitFor(() => expect(mocks.rawSign).toHaveBeenCalled());
      expect(mocks.listeners.size).toBe(1);
      controller.abort(new Error('User canceled'));
      await rejected;
      expect(mocks.listeners.size).toBe(0);
      finish();
      await stuck;
      if (stage === 'switch') expect(mocks.smartSign).not.toHaveBeenCalled();
    },
  );
  it('does not switch or prompt for a canceled request', async () => {
    const signal = AbortSignal.abort();
    await expect(
      useMessageSigner({ chainId: 1 })!.sign('message', { signal }),
    ).rejects.toThrow();
    expect(mocks.switchChain).not.toHaveBeenCalled();
  });
});
