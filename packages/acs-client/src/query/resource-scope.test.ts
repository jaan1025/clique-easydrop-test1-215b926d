import { QueryClient, skipToken } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { createAcsConfig, type RequestOptions } from '../transport';
import { getAllocationsByAddress } from '../actions/public/allocations-by-address';
import { getClaimData } from '../actions/public/claim';
import { pauseDistributor } from '../actions/admin/relay/pause';
import { allocationsByAddressQueryOptions } from './public/allocations-by-address';
import { appAllocationsByAddressQueryOptions } from './public/app-allocations-by-address';

describe('explicit ACS resource scope', () => {
  it('isolates concurrent apps and deployments using one connection and cache', async () => {
    const config = createAcsConfig({ baseUrl: 'https://acs.example.test' });
    const client = config.getClient('public');
    expect(config.getClient('public')).toBe(client);
    expect(config).not.toHaveProperty('appId');
    expect(client).not.toHaveProperty('deploymentId');
    const request = vi
      .spyOn(client, 'request')
      .mockImplementation(
        async <T>(_path: string, options?: RequestOptions): Promise<T> => {
          const { appId, deployment } = options?.body as Record<string, string>;
          return {
            data: [
              {
                batch: 'same-batch',
                allocation:
                  appId === 'a' ? (deployment === 'one' ? '10' : '20') : '30',
              },
            ],
          } as T;
        },
      );
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const scopes = [
      { appId: 'a', deploymentId: 'one' },
      { appId: 'a', deploymentId: 'two' },
      { appId: 'b', deploymentId: 'one' },
    ];
    const queries = scopes.map(scope =>
      allocationsByAddressQueryOptions(client, { ...scope, address: 'member' }),
    );
    const results = await Promise.all(
      queries.map(query => cache.fetchQuery(query)),
    );
    expect(results.map(result => result.totalAllocation)).toEqual([
      10n,
      20n,
      30n,
    ]);
    for (const [index, query] of queries.entries()) {
      expect(cache.getQueryData(query.queryKey)).toEqual(results[index]);
      await cache.fetchQuery(query);
      expect(request).toHaveBeenCalledWith(
        '/allocations',
        expect.objectContaining({
          body: expect.objectContaining({
            appId: scopes[index]!.appId,
            deployment: scopes[index]!.deploymentId,
          }),
        }),
      );
    }
    expect(request).toHaveBeenCalledTimes(3);
    cache.clear();
  });

  it('keeps app-wide allocation reads independent of deployment-scoped reads', async () => {
    const client = createAcsConfig({
      baseUrl: 'https://acs.example.test',
    }).getClient('public');
    const request = vi.spyOn(client, 'request').mockResolvedValue({ data: [] });
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    await cache.fetchQuery(
      allocationsByAddressQueryOptions(client, {
        appId: 'a',
        deploymentId: 'one',
        address: 'member',
      }),
    );
    await cache.fetchQuery(
      appAllocationsByAddressQueryOptions(client, {
        appId: 'a',
        address: 'member',
      }),
    );
    expect(request).toHaveBeenLastCalledWith(
      '/allocations',
      expect.objectContaining({
        body: expect.objectContaining({ appId: 'a', deployment: undefined }),
      }),
    );
    await cache.fetchQuery(
      appAllocationsByAddressQueryOptions(client, {
        appId: 'a',
        deploymentId: 'two',
        address: 'member',
        sig: 'tos',
      }),
    );
    expect(request).toHaveBeenLastCalledWith(
      '/allocations',
      expect.objectContaining({
        body: expect.objectContaining({
          appId: 'a',
          deployment: 'two',
          sig: 'tos',
        }),
      }),
    );
    cache.clear();
  });

  it('uses explicit scope for claim signatures and admin writes without leaking deploymentId onto the wire', async () => {
    const config = createAcsConfig({
      baseUrl: 'https://acs.example.test',
      admin: { credential: 'test-key' },
    });
    const client = config.getClient('public');
    const admin = config.getClient('admin');
    const request = vi
      .spyOn(client, 'request')
      .mockResolvedValue({ sig: '0x1234', released: '10' });
    const adminRequest = vi
      .spyOn(admin, 'request')
      .mockResolvedValue({ txHash: '0x1234' });
    await Promise.all(
      ['a', 'b'].map(appId =>
        getClaimData(client, {
          appId,
          deploymentId: `${appId}-deployment`,
          batch: 'batch',
          addressHandler: 'member',
          sig: `${appId}-tos`,
          extra: '0x',
        }),
      ),
    );
    await Promise.all(
      ['a', 'b'].map(appId =>
        pauseDistributor(admin, {
          appId,
          deploymentId: `${appId}-deployment`,
          projectAdmin: 'wallet',
        }),
      ),
    );
    for (const spy of [request, adminRequest]) {
      expect(spy.mock.calls.map(([, options]) => options?.body)).toEqual([
        expect.objectContaining({ appId: 'a', deployment: 'a-deployment' }),
        expect.objectContaining({ appId: 'b', deployment: 'b-deployment' }),
      ]);
      for (const [, options] of spy.mock.calls)
        expect(options?.body).not.toHaveProperty('deploymentId');
    }
  });

  it('rejects empty action scope and skips unresolved deployment queries', async () => {
    const client = createAcsConfig({
      baseUrl: 'https://acs.example.test',
    }).getClient('public');
    const request = vi.spyOn(client, 'request');
    await expect(
      getAllocationsByAddress(client, {
        appId: '',
        deploymentId: 'one',
        address: 'member',
      }),
    ).rejects.toThrow('appId');
    await expect(
      getAllocationsByAddress(client, {
        appId: 'a',
        deploymentId: '',
        address: 'member',
      }),
    ).rejects.toThrow('deploymentId');
    expect(
      allocationsByAddressQueryOptions(client, {
        appId: 'a',
        deploymentId: undefined,
        address: 'member',
      }).queryFn,
    ).toBe(skipToken);
    expect(request).not.toHaveBeenCalled();
  });
});
