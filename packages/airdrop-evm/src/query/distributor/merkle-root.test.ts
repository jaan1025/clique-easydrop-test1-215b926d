import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Address } from 'viem';
import { QueryClient, skipToken } from '@tanstack/react-query';
import { computeMerkleRoot } from '@airdrop/airdrop-base/distributor';
import { evmMerkleRootQueryOptions } from './merkle-root';

// CHARACTERIZATION (tests only) — pins the factory-level guards (null, not throw)
// and the real root on a valid allocation+proof. The root vector is SOURCED from
// the golden merkle suite (`airdrop-base/src/allocation/merkle.test.ts` — the
// `computeMerkleRoot('evm', { proof:[0xaa*32, 0x02*32], handler, amount:1000n })`
// case). `getAllocation` is mocked at the ACS action seam.

vi.mock('@airdrop/acs-client/actions', () => ({
  getAllocation: vi.fn(),
}));
const { getAllocation } = await import('@airdrop/acs-client/actions');
const mockAllocation = vi.mocked(getAllocation);

const ADDR = '0x1111111111111111111111111111111111111111' as Address;
const PROOF = [
  `0x${'aa'.repeat(32)}`,
  `0x${'02'.repeat(32)}`,
] as `0x${string}`[];
// Golden root for handler=ADDR, amount=1000n, proof=PROOF (merkle.test.ts).
const GOLDEN_ROOT =
  '0x4823a5f0f9127cba10a0689032b4a106dbcbff685bb3c95867a0e7461d8ec61b';

const acsClient = {} as never;
const params = {
  appId: 'app',
  deployment: 'dep',
  chainId: 1,
  batch: 'batch',
  handler: ADDR,
};

const callQueryFn = (): Promise<unknown> => {
  const { queryFn } = evmMerkleRootQueryOptions(acsClient, params);
  if (queryFn === skipToken)
    throw new Error('expected a queryFn, got skipToken');
  return (queryFn as () => Promise<unknown>)();
};

describe('evmMerkleRootQueryOptions — queryFn [characterization]', () => {
  afterEach(() => vi.clearAllMocks());

  it('skipToken when batch or handler is missing', () => {
    expect(
      evmMerkleRootQueryOptions(acsClient, { ...params, batch: undefined })
        .queryFn,
    ).toBe(skipToken);
    expect(
      evmMerkleRootQueryOptions(acsClient, { ...params, handler: undefined })
        .queryFn,
    ).toBe(skipToken);
  });

  it('null when getAllocation returns undefined', async () => {
    mockAllocation.mockResolvedValue(undefined as never);
    await expect(callQueryFn()).resolves.toBeNull();
  });

  it('resolves a single-leaf root when proof is empty', async () => {
    mockAllocation.mockResolvedValue({
      allocation: '1000',
      addressHandler: ADDR,
      extra: { proof: [] },
    } as never);
    await expect(callQueryFn()).resolves.toBe(
      '0xa2b4b908e088277d326a68823c1b1c13c6c8526aeeed4dc4693726c282ddccd7',
    );
  });

  it('null when allocation is missing', async () => {
    mockAllocation.mockResolvedValue({
      addressHandler: ADDR,
      extra: { proof: PROOF },
    } as never);
    await expect(callQueryFn()).resolves.toBeNull();
  });

  it('null when addressHandler is missing', async () => {
    mockAllocation.mockResolvedValue({
      allocation: '1000',
      extra: { proof: PROOF },
    } as never);
    await expect(callQueryFn()).resolves.toBeNull();
  });

  it('real root on a valid allocation + proof', async () => {
    mockAllocation.mockResolvedValue({
      allocation: '1000',
      addressHandler: ADDR,
      extra: { proof: PROOF },
    } as never);
    await expect(callQueryFn()).resolves.toBe(GOLDEN_ROOT);
    expect(mockAllocation).toHaveBeenCalledExactlyOnceWith(acsClient, {
      appId: params.appId,
      deploymentId: params.deployment,
      batch: params.batch,
      addressHandler: params.handler,
      sig: undefined,
    });
  });
});

it.each([false, true])(
  'forwards gated authorization when resolving a root in dynamic=%s',
  async dynamicRecipient => {
    const handler = '0x52908400098527886E0F7030069857D2E4169EE7';
    mockAllocation.mockResolvedValue({
      batch: 'batch',
      addressHandler: handler,
      allocation: '100',
      extra: { proof: [] },
    } as never);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { gcTime: 0, retry: false } },
    });
    const root = await queryClient.fetchQuery(
      evmMerkleRootQueryOptions(acsClient, {
        ...params,
        handler,
        dynamicRecipient,
        sig: 'tos-signature',
      }),
    );
    expect(mockAllocation).toHaveBeenCalledWith(
      acsClient,
      expect.objectContaining({
        addressHandler: handler,
        sig: 'tos-signature',
      }),
    );
    expect(root).toBe(
      computeMerkleRoot('evm', {
        handler,
        amount: 100n,
        proof: [],
        dynamicRecipient,
      }),
    );
    queryClient.clear();
  },
);
