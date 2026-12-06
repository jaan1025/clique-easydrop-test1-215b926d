import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import type { Allocation } from '../../model';
import type { AcsClient } from '../../transport';
import { appAllocationsByAddressQueryOptions } from './app-allocations-by-address';
import { acsKeys } from '../keys';

const allocation = (batch: string): Allocation => ({
  batch,
  addressHandler: 'recipient',
  allocation: '100',
  claimAt: null,
  extra: null,
});

it.each([
  {
    param: 'deployment',
    first: { deploymentId: 'project-a' },
    second: { deploymentId: 'project-b' },
  },
  {
    param: 'address resolution mode',
    first: {},
    second: { isBoundAddress: true },
  },
])('fetches the correct allocations when the $param changes', async ({ first, second }) => {
  const cache = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  const request = vi
    .fn()
    .mockResolvedValueOnce({ data: [allocation('first-batch')] })
    .mockResolvedValueOnce({ data: [allocation('second-batch')] });
  const client: AcsClient = {
    kind: 'public',
    request,
  };
  const address = '0xabcdef0000000000000000000000000000000000';
  const firstQuery = appAllocationsByAddressQueryOptions(client, { appId: 'app', address, ...first });
  const secondQuery = appAllocationsByAddressQueryOptions(client, { appId: 'app', address, ...second });

  await expect(cache.fetchQuery(firstQuery)).resolves.toEqual([allocation('first-batch')]);
  await expect(cache.fetchQuery(secondQuery)).resolves.toEqual([allocation('second-batch')]);
  await expect(cache.fetchQuery(firstQuery)).resolves.toEqual([allocation('first-batch')]);
  expect(request).toHaveBeenCalledTimes(2);

  await cache.invalidateQueries({
    queryKey: acsKeys.public.appAllocationsByAddress({ appId: 'app', address }),
  });
  expect(cache.getQueryState(firstQuery.queryKey)?.isInvalidated).toBe(true);
  expect(cache.getQueryState(secondQuery.queryKey)?.isInvalidated).toBe(true);
});
