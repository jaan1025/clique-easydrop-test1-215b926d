import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import type { AcsClient } from '../transport';
import { allocationsQueryOptions } from './admin/allocations';
import { allocationsByAddressQueryOptions } from './public/allocations-by-address';
import { triggerClaimQuoteQueryOptions } from './admin/trigger-claim';
import { triggerClaim } from '../actions/admin/trigger-claim';
const handler = '0x52908400098527886E0F7030069857D2E4169EE7';
function fixture() {
  const request = vi.fn(async (url: string) => {
    if (url.startsWith('/admin/allocation/'))
      return { allocations: [], total: 0 };
    if (url === '/admin/trigger_claim' || url === '/claim')
      return { released: '100', sig: '0x1234' };
    return { data: [] };
  });
  return {
    request,
    client: {
      request,
    } as unknown as AcsClient,
    cache: new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    }),
  };
}
describe('allocation handler identity', () => {
  it('retains exact handler case in admin filters and caches', async () => {
    const { client, request, cache } = fixture();
    const original = allocationsQueryOptions(client, {
      appId: 'app',
      filterAddressHandler: handler,
    });
    const lower = allocationsQueryOptions(client, {
      appId: 'app',
      filterAddressHandler: handler.toLowerCase(),
    });
    expect(original.queryKey).not.toEqual(lower.queryKey);
    await cache.fetchQuery(original);
    expect(request).toHaveBeenCalledWith(
      '/admin/allocation/app',
      expect.objectContaining({
        query: expect.objectContaining({ filterAddressHandler: handler }),
      }),
    );
  });
  it('retains direct handler lookups while normalizing reverse wallet lookups', async () => {
    const { client, request, cache } = fixture();
    for (const isBoundAddress of [false, true]) {
      await cache.fetchQuery(
        allocationsByAddressQueryOptions(client, {
          appId: 'app',
          deploymentId: 'project',
          address: handler,
          isBoundAddress,
        }),
      );
      expect(request).toHaveBeenLastCalledWith(
        '/allocations',
        expect.objectContaining({
          body: expect.objectContaining({
            address: isBoundAddress ? handler.toLowerCase() : handler,
          }),
        }),
      );
    }
    expect(
      allocationsByAddressQueryOptions(client, {
        appId: 'app',
        deploymentId: 'project',
        address: handler,
      }).queryKey,
    ).not.toEqual(
      allocationsByAddressQueryOptions(client, {
        appId: 'app',
        deploymentId: 'project',
        address: handler.toLowerCase(),
      }).queryKey,
    );
  });
  it('partitions quotes by wallet selection and recipient and sends walletSet to both calls', async () => {
    const { client, request, cache } = fixture();
    const input = {
      appId: 'app',
      deploymentId: 'project',
      batch: 'batch',
      addressHandler: handler,
    };
    const unbound = triggerClaimQuoteQueryOptions(client, input);
    const bound = triggerClaimQuoteQueryOptions(client, {
      ...input,
      walletSet: 'evm',
      recipient: handler,
    });
    const changed = triggerClaimQuoteQueryOptions(client, {
      ...input,
      walletSet: 'evm',
      recipient: 'other',
    });
    expect(unbound.queryKey).not.toEqual(bound.queryKey);
    expect(bound.queryKey).not.toEqual(changed.queryKey);
    await cache.fetchQuery(bound);
    await triggerClaim(client, { ...input, walletSet: 'evm', extra: '0xabcd' });
    for (const [, options] of request.mock.calls as unknown as [
      string,
      { body: object },
    ][]) {
      expect(options.body).toMatchObject({
        addressHandler: handler,
        walletSet: 'evm',
      });
      expect(options.body).not.toHaveProperty('recipient');
    }
  });
});

it('preserves app-wide handler identity and separates deployment and lookup mode', async () => {
  const { appAllocationsByAddressQueryOptions } =
    await import('./public/app-allocations-by-address');
  const { client, request, cache } = fixture();
  const base = appAllocationsByAddressQueryOptions(client, {
    appId: 'app',
    address: handler,
  });
  await cache.fetchQuery(base);
  expect(request).toHaveBeenLastCalledWith(
    '/allocations',
    expect.objectContaining({
      body: expect.objectContaining({ address: handler }),
    }),
  );
  expect(base.queryKey).not.toEqual(
    appAllocationsByAddressQueryOptions(client, {
      appId: 'app',
      address: handler,
      isBoundAddress: true,
    }).queryKey,
  );
  expect(base.queryKey).not.toEqual(
    appAllocationsByAddressQueryOptions(client, {
      appId: 'app',
      address: handler,
      deploymentId: 'other',
    }).queryKey,
  );
});

it('includes the selected wallet in public quote identity and request', async () => {
  const { claimQuoteQueryOptions } = await import('./public/claim-quote');
  const { client, request, cache } = fixture();
  const input = {
    appId: 'app',
    deploymentId: 'project',
    batch: 'batch',
    addressHandler: handler,
    sig: 'tos',
  };
  const plain = claimQuoteQueryOptions(client, input);
  const bound = claimQuoteQueryOptions(client, {
    ...input,
    walletSet: 'evm',
    recipient: handler,
  });
  expect(plain.queryKey).not.toEqual(bound.queryKey);
  await cache.fetchQuery(bound);
  expect(request).toHaveBeenLastCalledWith(
    '/claim',
    expect.objectContaining({
      body: expect.objectContaining({
        addressHandler: handler,
        walletSet: 'evm',
      }),
    }),
  );
});

it('shares the direct allocation cache for implicit and explicit false', () => {
  const { client } = fixture();
  const direct = allocationsByAddressQueryOptions(client, {
    appId: 'app',
    deploymentId: 'project',
    address: handler,
  });
  expect(direct.queryKey).toEqual(
    allocationsByAddressQueryOptions(client, {
      appId: 'app',
      deploymentId: 'project',
      address: handler,
      isBoundAddress: false,
    }).queryKey,
  );
  expect(direct.queryKey).not.toEqual(
    allocationsByAddressQueryOptions(client, {
      appId: 'app',
      deploymentId: 'project',
      address: handler,
      isBoundAddress: true,
    }).queryKey,
  );
});
