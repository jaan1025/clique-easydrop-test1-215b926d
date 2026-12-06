import { QueryClient, skipToken } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../transport';
import { createAcsError } from '../../transport';
import { getAddressBindingsByAddress } from '../../actions/public/connect-address';
import {
  addressBindingsQueryOptions,
  addressBindingsByAddressQueryOptions,
} from './connect-address';

const wallet = '0x52908400098527886E0F7030069857D2E4169EE7';
function fixture() {
  const response = {
    data: {
      addressHandler: 'did:privy:MemberA',
      wallet: [{ walletSet: 'evm', addressHandler: wallet }],
    },
  };
  const request = vi.fn().mockResolvedValue(response);
  return {
    client: { request } as unknown as AcsClient,
    request,
    response,
    cache: new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    }),
  };
}

describe('address binding lookup direction', () => {
  it.each([wallet, wallet.toLowerCase(), 'did:privy:MemberA'])(
    'preserves handler %s for forward lookup',
    async addressHandler => {
      const { client, request, response, cache } = fixture();
      expect(
        await cache.fetchQuery(
          addressBindingsQueryOptions(client, { appId: 'app', addressHandler }),
        ),
      ).toEqual(response);
      expect(request).toHaveBeenCalledWith('/connect_address', {
        query: {
          appId: 'app',
          address: addressHandler,
          isReverseResolve: false,
        },
      });
    },
  );

  it.each([
    [wallet, wallet.toLowerCase()],
    [
      'So11111111111111111111111111111111111111112',
      'So11111111111111111111111111111111111111112',
    ],
  ])(
    'resolves wallet %s without rewriting the returned handler',
    async (address, normalized) => {
      const { client, request, response, cache } = fixture();
      expect(
        await getAddressBindingsByAddress(client, { appId: 'app', address }),
      ).toEqual(response);
      expect(request).toHaveBeenLastCalledWith('/connect_address', {
        query: { appId: 'app', address: normalized, isReverseResolve: true },
      });
      expect(
        await cache.fetchQuery(
          addressBindingsByAddressQueryOptions(client, {
            appId: 'app',
            address,
          }),
        ),
      ).toEqual(response);
      expect(request).toHaveBeenCalledWith('/connect_address', {
        query: { appId: 'app', address: normalized, isReverseResolve: true },
      });
    },
  );

  it('separates direction and handler case while sharing normalized wallet keys', () => {
    const { client } = fixture();
    const forward = addressBindingsQueryOptions(client, {
      appId: 'app',
      addressHandler: wallet,
    });
    const lower = addressBindingsQueryOptions(client, {
      appId: 'app',
      addressHandler: wallet.toLowerCase(),
    });
    const reverse = addressBindingsByAddressQueryOptions(client, {
      appId: 'app',
      address: wallet,
    });
    expect(forward.queryKey).not.toEqual(lower.queryKey);
    expect(lower.queryKey).not.toEqual(reverse.queryKey);
    expect(reverse.queryKey).toEqual(
      addressBindingsByAddressQueryOptions(client, {
        appId: 'app',
        address: wallet.toLowerCase(),
      }).queryKey,
    );
    expect(forward.queryKey).not.toEqual(
      addressBindingsQueryOptions(client, {
        appId: 'other',
        addressHandler: wallet,
      }).queryKey,
    );
    expect(reverse.queryKey).not.toEqual(
      addressBindingsByAddressQueryOptions(client, {
        appId: 'other',
        address: wallet,
      }).queryKey,
    );
  });

  it('skips queries with missing identities', () => {
    const { client } = fixture();
    expect(
      addressBindingsQueryOptions(client, {
        appId: 'app',
        addressHandler: undefined,
      }).queryFn,
    ).toBe(skipToken);
    expect(
      addressBindingsByAddressQueryOptions(client, {
        appId: 'app',
        address: undefined,
      }).queryFn,
    ).toBe(skipToken);
  });

  it.each([
    [404, 'Address not found'],
    [400, 'Address bound to multiple address handlers'],
  ])(
    'preserves backend error %s for reverse lookup',
    async (status, message) => {
      const { client, request } = fixture();
      const error = createAcsError({
        status,
        message,
        statusText: '',
        body: {},
        url: '/connect_address',
      });
      request.mockRejectedValue(error);
      await expect(
        getAddressBindingsByAddress(client, { appId: 'app', address: wallet }),
      ).rejects.toBe(error);
      expect(request).toHaveBeenCalledTimes(1);
    },
  );
});
