import { describe, expect, it, vi } from 'vitest';
import type { AcsClient } from '../../transport';
import { createAcsError } from '../../transport';
import {
  getAllocation,
  getBoundAddressAllocation,
} from './allocations-by-address';

const wallet = '0x52908400098527886E0F7030069857D2E4169EE7';
const row = (batch: string, addressHandler: string) => ({
  batch,
  addressHandler,
  allocation: '100',
  claimAt: null,
  extra: { proof: [] },
});
function fixture() {
  const selected = row('selected', 'did:privy:MemberA');
  const request = vi.fn().mockResolvedValue({
    data: [row('other', selected.addressHandler), selected],
  });
  const client = {
    request,
  } as unknown as AcsClient;
  return { client, request, selected };
}

describe('single-batch allocation lookups', () => {
  it.each([wallet, wallet.toLowerCase(), 'did:privy:MemberA'])(
    'preserves exact handler %s and performs a direct lookup',
    async addressHandler => {
      const { client, request } = fixture();
      const selected = row('selected', addressHandler);
      request.mockResolvedValue({
        data: [row('other', addressHandler), selected],
      });
      expect(
        await getAllocation(client, {
          appId: 'app',
          batch: 'selected',
          addressHandler,
          sig: 'tos',
          deploymentId: 'override',
        }),
      ).toEqual(selected);
      expect(request).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledWith('/allocations', {
        method: 'POST',
        body: {
          appId: 'app',
          deployment: 'override',
          address: addressHandler,
          isBoundAddress: false,
          sig: 'tos',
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
    'looks up the bound handler using wallet %s',
    async (address, normalized) => {
      const { client, request, selected } = fixture();
      expect(
        await getBoundAddressAllocation(client, {
          appId: 'app',
          deploymentId: 'default-deployment',
          batch: 'selected',
          address,
          sig: 'tos',
        }),
      ).toEqual(selected);
      expect(request).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledWith('/allocations', {
        method: 'POST',
        body: {
          appId: 'app',
          deployment: 'default-deployment',
          address: normalized,
          isBoundAddress: true,
          sig: 'tos',
        },
      });
    },
  );

  it('returns null for a missing batch or an unbound wallet', async () => {
    const { client, request } = fixture();
    expect(
      await getAllocation(client, {
        appId: 'app',
        deploymentId: 'default-deployment',
        batch: 'missing',
        addressHandler: wallet,
      }),
    ).toBeNull();
    expect(
      await getBoundAddressAllocation(client, {
        appId: 'app',
        deploymentId: 'default-deployment',
        batch: 'missing',
        address: wallet,
      }),
    ).toBeNull();
    request.mockResolvedValue({ data: [] });
    expect(
      await getBoundAddressAllocation(client, {
        appId: 'app',
        deploymentId: 'default-deployment',
        batch: 'selected',
        address: wallet,
      }),
    ).toBeNull();
  });

  it('propagates ambiguous bindings without falling back to the wallet own allocation', async () => {
    const { client, request } = fixture();
    const error = createAcsError({
      status: 400,
      statusText: 'Bad Request',
      body: {},
      url: '/allocations',
      message: 'Address is bound to multiple address handlers',
    });
    request.mockRejectedValue(error);
    await expect(
      getBoundAddressAllocation(client, {
        appId: 'app',
        deploymentId: 'default-deployment',
        batch: 'selected',
        address: wallet,
      }),
    ).rejects.toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
