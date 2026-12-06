import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildToSMessage } from '@airdrop/acs-client/model';
import { sha256Hex } from '@airdrop/shared/utils';
import { useEnsureToSSigned } from './use-ensure-tos-signed';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  ensureSigned: vi.fn(),
  signer: vi.fn(),
  queryClient: vi.fn(),
}));
vi.mock('@airdrop/acs-client/react', () => ({
  usePublicClient: () => ({ request: mocks.request }),
}));
vi.mock('@airdrop/chain-evm-kit/react', () => ({
  useMessageSigner: mocks.signer,
}));
vi.mock('@airdrop/tos-signer-base', () => ({
  useTermsSigning: () => ({ ensureSigned: mocks.ensureSigned }),
}));
vi.mock('@tanstack/react-query', async original => ({
  ...(await original<typeof import('@tanstack/react-query')>()),
  useQuery: () => ({ data: undefined }),
  useQueryClient: mocks.queryClient,
}));
let cache: QueryClient;
const sign = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  mocks.queryClient.mockReturnValue(cache);
  mocks.signer.mockImplementation(({ chainId }: { chainId: number }) => ({
    account: '0xabc',
    network: `eip155:${chainId}`,
    sign,
  }));
  mocks.ensureSigned.mockResolvedValue('signature');
  mocks.request.mockResolvedValue({
    tosMessage: 'Terms',
    tosTemplate: '{address} {TOS_HASH}',
  });
});
afterEach(() => cache.clear());

it('prepares the exact ACS message with app/deployment scope and captured chain signer', async () => {
  const old = useEnsureToSSigned({
    appId: 'a',
    deploymentId: 'first',
    chainId: 1,
  });
  const latest = useEnsureToSSigned({
    appId: 'b',
    deploymentId: 'second',
    chainId: 2,
  });
  await expect(old.ensureToSSigned()).resolves.toBe('signature');
  expect(mocks.ensureSigned).toHaveBeenLastCalledWith({
    terms: {
      scope: 'acs:a:first',
      content: 'Terms',
      message: buildToSMessage('{address} {TOS_HASH}', {
        address: '0xabc',
        tosHash: await sha256Hex('Terms'),
      }),
    },
    signer: { account: '0xabc', network: 'eip155:1', sign },
    skipDialog: undefined,
  });
  await latest.ensureToSSigned({ skipDialog: true });
  expect(mocks.ensureSigned).toHaveBeenLastCalledWith(
    expect.objectContaining({
      terms: expect.objectContaining({
        scope: 'acs:b:second',
      }),
      signer: expect.objectContaining({ network: 'eip155:2' }),
      skipDialog: true,
    }),
  );
});

it('keeps a pending document fetch bound to its original resource and account', async () => {
  let resolve!: (value: { tosMessage: string; tosTemplate: string }) => void;
  mocks.request.mockReturnValue(
    new Promise(yes => {
      resolve = yes;
    }),
  );
  const first = useEnsureToSSigned({
    appId: 'a',
    deploymentId: 'first',
    chainId: 1,
  }).ensureToSSigned();
  mocks.signer.mockReturnValue({ account: '0xdef', network: 'eip155:2', sign });
  useEnsureToSSigned({ appId: 'b', deploymentId: 'second', chainId: 2 });
  resolve({ tosMessage: 'Original', tosTemplate: 'A: {address} {TOS_HASH}' });
  await first;
  expect(mocks.ensureSigned).toHaveBeenCalledWith(
    expect.objectContaining({
      terms: expect.objectContaining({
        scope: 'acs:a:first',
        message: expect.stringContaining('A: 0xabc'),
      }),
      signer: expect.objectContaining({
        account: '0xabc',
        network: 'eip155:1',
      }),
    }),
  );
});

it('reuses the ACS document query and never signs on source errors', async () => {
  const hook = useEnsureToSSigned({
    appId: 'a',
    deploymentId: 'first',
    chainId: 1,
  });
  await hook.ensureToSSigned();
  await hook.ensureToSSigned();
  expect(mocks.request).toHaveBeenCalledTimes(1);
  mocks.request.mockRejectedValue(new Error('Document unavailable'));
  await expect(
    useEnsureToSSigned({
      appId: 'b',
      deploymentId: 'first',
      chainId: 1,
    }).ensureToSSigned(),
  ).rejects.toThrow('Document unavailable');
  expect(mocks.ensureSigned).toHaveBeenCalledTimes(2);
});
