/* eslint-disable react-hooks/rules-of-hooks -- The hook runtime is mocked to exercise the submission sequence offline. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encodePacked, keccak256 } from 'viem';
import type { Allocation, WalletSet } from '@airdrop/acs-client/model';
import { useClaim } from './use-claim';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  wallet: vi.fn(),
  mode: vi.fn(),
  consumed: vi.fn(),
  configurations: vi.fn(),
  strategies: vi.fn(),
  prepare: vi.fn(),
  claim: vi.fn(),
  confirm: vi.fn(),
  tos: vi.fn(),
}));
vi.mock('@tanstack/react-query', async original => ({
  ...(await original<typeof import('@tanstack/react-query')>()),
  useMutation: (options: { mutationFn: () => Promise<unknown> }) => ({
    mutateAsync: options.mutationFn,
  }),
}));
vi.mock('wagmi', () => ({
  useConfig: () => ({}),
  usePublicClient: () => ({}),
}));
vi.mock('wagmi/actions', () => ({ getWalletClient: mocks.wallet }));
vi.mock('@airdrop/acs-client/react', () => ({
  usePublicClient: () => ({
    request: mocks.request,
  }),
  useDeployment: () => ({ data: { roles: {} } }),
}));
vi.mock('@airdrop/chain-evm-kit/react', () => ({
  useEnsureChainSwitched: () => ({ ensureChainSwitched: vi.fn() }),
}));
vi.mock('./use-ensure-tos-signed', () => ({
  useEnsureToSSigned: () => ({ ensureToSSigned: mocks.tos }),
}));
vi.mock('@airdrop/airdrop-evm/contracts', async original => ({
  ...(await original<typeof import('@airdrop/airdrop-evm/contracts')>()),
  getDynamicRecipient: mocks.mode,
  getConsumption: mocks.consumed,
  getConfigurationIds: mocks.configurations,
  getStrategies: mocks.strategies,
  prepareEvmDistributorClaim: mocks.prepare,
  distributorClaim: mocks.claim,
  confirmTransaction: mocks.confirm,
}));
const a = '0x52908400098527886E0F7030069857D2E4169EE7';
const b = '0x1111111111111111111111111111111111111111';
let allocation: Allocation;
const flow = (walletSet?: WalletSet) =>
  useClaim({
    acsAppId: 'app',
    acsDeployment: 'project',
    chainId: 8453,
    distributor: b,
    batch: 'batch',
    addressHandler: allocation.addressHandler,
    walletSet,
  });
const signs = () =>
  mocks.request.mock.calls.filter(
    ([url, options]) => url === '/claim' && options.body.extra,
  );
beforeEach(() => {
  vi.resetAllMocks();
  allocation = {
    batch: 'batch',
    addressHandler: a,
    allocation: '100',
    claimAt: null,
    extra: { proof: [] },
  };
  mocks.wallet.mockResolvedValue({ account: { address: a } });
  mocks.tos.mockResolvedValue('tos-signature');
  mocks.mode.mockResolvedValue(false);
  mocks.consumed.mockResolvedValue({ consumed: 0n });
  mocks.configurations.mockResolvedValue(['0xconfig']);
  mocks.strategies.mockResolvedValue({ strategies: [] });
  mocks.prepare.mockResolvedValue({ extra: '0xabcd' });
  mocks.claim.mockResolvedValue({ hash: 'submitted' });
  mocks.confirm.mockResolvedValue({ transactionHash: 'confirmed' });
  mocks.request.mockImplementation(async (url, options) => {
    if (url === '/allocations') return { data: [allocation] };
    if (url === '/claim')
      return {
        released: '100',
        sig: options.body.extra ? '0x1234' : null,
      };
    throw new Error(`Unexpected endpoint: ${url}`);
  });
});
describe('default wallet claim flow', () => {
  it('authorizes gated reads and preserves the returned handler and empty proof', async () => {
    await expect(flow().mutateAsync()).resolves.toEqual({
      transactionHash: 'confirmed',
    });
    expect(mocks.request).toHaveBeenCalledWith(
      '/allocations',
      expect.objectContaining({
        body: expect.objectContaining({
          address: a,
          sig: 'tos-signature',
        }),
      }),
    );
    expect(signs()[0]![1].body).toMatchObject({
      addressHandler: a,
      sig: 'tos-signature',
      extra: '0xabcd',
    });
    expect(mocks.claim.mock.calls[0]![2]).toMatchObject({
      proof: [],
      onBehalfOf: a,
    });
    expect(mocks.claim.mock.calls[0]![2]).not.toHaveProperty('handler');
    expect(
      mocks.request.mock.calls.some(([url]) => url === '/connect_address'),
    ).toBe(false);
    for (const [, options] of mocks.request.mock.calls.filter(
      ([url]) => url === '/claim',
    )) {
      expect(options.body.walletSet).toBeUndefined();
    }
  });
  it.each([a, a.toLowerCase(), a.replace('E', 'e')])(
    'claims an unbound dynamic handler %s using its original bytes',
    async handler => {
      mocks.mode.mockResolvedValue(true);
      allocation.addressHandler = handler;
      await expect(flow().mutateAsync()).resolves.toEqual({
        transactionHash: 'confirmed',
      });
      const handlerHash = keccak256(encodePacked(['string'], [handler]));
      const root = keccak256(
        encodePacked(['bytes32', 'uint256'], [handlerHash, 100n]),
      );
      expect(mocks.consumed).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ handlerHash, root }),
      );
      expect(mocks.prepare).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ root }),
      );
      expect(mocks.claim.mock.calls[0]![2]).toMatchObject({
        handlerHash,
        onBehalfOf: a,
      });
      for (const [, options] of mocks.request.mock.calls.filter(
        ([url]) => url === '/claim',
      )) {
        expect(options.body.addressHandler).toBe(handler);
        expect(options.body.walletSet).toBeUndefined();
      }
    },
  );
  it.each(['evm', 'custody'])(
    'uses the explicitly selected wallet set %s',
    async walletSet => {
      mocks.mode.mockResolvedValue(true);
      allocation.addressHandler = 'did:privy:MemberA';
      mocks.wallet.mockResolvedValue({ account: { address: b } });
      await expect(flow(walletSet).mutateAsync()).resolves.toEqual({
        transactionHash: 'confirmed',
      });
      expect(
        mocks.request.mock.calls.filter(([url]) => url === '/connect_address'),
      ).toHaveLength(0);
      expect(mocks.claim.mock.calls[0]![2]).toMatchObject({
        handlerHash: keccak256(encodePacked(['string'], ['did:privy:MemberA'])),
        onBehalfOf: b,
      });
      for (const [, options] of mocks.request.mock.calls.filter(
        ([url]) => url === '/claim',
      )) {
        expect(options.body).toMatchObject({
          addressHandler: 'did:privy:MemberA',
          walletSet,
        });
      }
    },
  );
  it('propagates ACS rejection of a missing wallet set without dropping the parameter', async () => {
    mocks.mode.mockResolvedValue(true);
    const request = mocks.request.getMockImplementation()!;
    mocks.request.mockImplementation(async (url, options) => {
      if (url === '/claim')
        throw new Error('Address not found, wallet_set custody');
      return request(url, options);
    });
    await expect(flow('custody').mutateAsync()).rejects.toThrow(
      'wallet_set custody',
    );
    expect(
      mocks.request.mock.calls.filter(([url]) => url === '/claim'),
    ).toHaveLength(1);
    expect(
      mocks.request.mock.calls.find(([url]) => url === '/claim')![1].body
        .walletSet,
    ).toBe('custody');
    expect(mocks.claim).not.toHaveBeenCalled();
  });
  it('does not rewrite an explicitly supplied wallet set in static mode', async () => {
    await flow('custody').mutateAsync();
    for (const [, options] of mocks.request.mock.calls.filter(
      ([url]) => url === '/claim',
    )) {
      expect(options.body.walletSet).toBe('custody');
    }
    expect(
      mocks.request.mock.calls.some(([url]) => url === '/connect_address'),
    ).toBe(false);
  });
  it.each(['quote', 'co-sign'])(
    'stops when ACS rejects a changed recipient during %s',
    async phase => {
      mocks.mode.mockResolvedValue(true);
      const request = mocks.request.getMockImplementation()!;
      mocks.request.mockImplementation(async (url, options) => {
        if (
          url === '/claim' &&
          Boolean(options.body.extra) === (phase === 'co-sign')
        ) {
          throw new Error('Recipient authorization failed');
        }
        return request(url, options);
      });
      await expect(flow().mutateAsync()).rejects.toThrow(
        'Recipient authorization failed',
      );
      expect(mocks.claim).not.toHaveBeenCalled();
      expect(
        mocks.request.mock.calls.filter(([url]) => url === '/connect_address'),
      ).toHaveLength(0);
    },
  );
  it('does not use static encoding when reading the mode fails', async () => {
    mocks.mode.mockRejectedValue(new Error('RPC unavailable'));
    await expect(flow().mutateAsync()).rejects.toThrow('RPC unavailable');
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it('does not co-sign for an unpublished root', async () => {
    mocks.configurations.mockResolvedValue([]);
    await expect(flow().mutateAsync()).rejects.toThrow('no enabled');
    expect(signs()).toHaveLength(0);
  });
  it('does not submit when released changes during co-signing', async () => {
    mocks.request.mockImplementation(async (url, options) => {
      if (url === '/allocations') return { data: [allocation] };
      return { released: options.body.extra ? '90' : '100', sig: '0x1234' };
    });
    await expect(flow().mutateAsync()).rejects.toThrow(
      'released amount changed',
    );
    expect(mocks.claim).not.toHaveBeenCalled();
  });
  it('does not submit after the wallet changes during signing', async () => {
    mocks.wallet
      .mockResolvedValueOnce({ account: { address: a } })
      .mockResolvedValueOnce({ account: { address: b } });
    await expect(flow().mutateAsync()).rejects.toThrow(
      'connected wallet changed',
    );
    expect(mocks.claim).not.toHaveBeenCalled();
  });
  it('propagates cancellation and reverts without success', async () => {
    mocks.claim.mockRejectedValueOnce(new Error('User rejected'));
    await expect(flow().mutateAsync()).rejects.toThrow('User rejected');
    expect(mocks.confirm).not.toHaveBeenCalled();
    mocks.confirm.mockRejectedValueOnce(new Error('Transaction reverted'));
    await expect(flow().mutateAsync()).rejects.toThrow('Transaction reverted');
  });
});
