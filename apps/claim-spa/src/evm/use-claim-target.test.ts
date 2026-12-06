/* eslint-disable react-hooks/rules-of-hooks -- QueryObserver exercises the hook's query without a browser renderer. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { useClaimTarget } from './use-claim-target';

const state = vi.hoisted(() => ({
  request: vi.fn(),
  handler: 'did:privy:MemberA',
  targetBatch: '',
  observe: vi.fn(),
}));
vi.mock('@airdrop/shared/env', () => ({
  get acsTargetBatch() {
    return state.targetBatch;
  },
}));
vi.mock('@tanstack/react-query', async original => ({
  ...(await original<typeof import('@tanstack/react-query')>()),
  useQuery: state.observe,
}));
vi.mock('../../../../packages/acs-client/src/react/use-acs-config', () => ({
  usePublicClient: () => ({ request: state.request }),
}));
vi.mock('../acs/use-airdrop-info', () => ({
  useAirdropInfo: () => ({
    acsAppId: 'app',
    acsDeployment: 'deployment',
    deploymentQuery: { data: { roles: {}, chainId: 1 } },
  }),
}));
vi.mock('@airdrop/airdrop-evm/react', () => ({
  useDynamicRecipient: () => ({ data: true }),
}));
vi.mock('./use-allocation-handler', () => ({
  useAllocationHandler: () => ({ data: { addressHandler: state.handler } }),
}));

const first = {
  batch: 'z-first',
  addressHandler: 'did:privy:MemberA',
  allocation: '10',
  claimAt: null,
  extra: { proof: [] },
};
const last = { ...first, batch: 'a-last', allocation: '20' };
let cache: QueryClient;
let observer: QueryObserver;
beforeEach(() => {
  state.handler = 'did:privy:MemberA';
  state.targetBatch = '';
  state.request.mockReset().mockResolvedValue({ data: [first, last] });
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  state.observe.mockImplementation(options => {
    observer = new QueryObserver(cache, options);
    return observer.getCurrentResult();
  });
});

const target = () => useClaimTarget({ address: 'wallet' }).allocationQuery;

describe('claim target', () => {
  it('waits for data, selects the last server-ordered batch, and preserves handler identity', async () => {
    expect(target().data).toBeUndefined();
    const result = await observer.refetch();
    expect(result.data).toEqual({ batch: 'a-last', allocation: last });
    expect(state.request).toHaveBeenLastCalledWith(
      '/allocations',
      expect.objectContaining({
        body: expect.objectContaining({
          address: 'did:privy:MemberA',
          isBoundAddress: false,
        }),
      }),
    );
    state.handler = 'did:privy:membera';
    expect(target().data).toBeUndefined();
    await observer.refetch();
    expect(state.request).toHaveBeenLastCalledWith(
      '/allocations',
      expect.objectContaining({
        body: expect.objectContaining({ address: 'did:privy:membera' }),
      }),
    );
  });
  it('uses the configured batch even when absent, and handles empty responses', async () => {
    state.targetBatch = 'z-first';
    target();
    expect((await observer.refetch()).data).toEqual({
      batch: 'z-first',
      allocation: first,
    });
    state.targetBatch = 'missing';
    expect(target().data).toEqual({ batch: 'missing', allocation: undefined });
    state.targetBatch = '';
    state.request.mockResolvedValue({ data: [] });
    target();
    expect((await observer.refetch()).data).toEqual({
      batch: undefined,
      allocation: undefined,
    });
  });
});
