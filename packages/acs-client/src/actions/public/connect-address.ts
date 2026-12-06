import type { AppScope } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import { normalizeEvmAddress, type AddressBindingResult } from '../../model';

export interface GetAddressBindingsParams extends AppScope {
  addressHandler: string;
}

export interface GetAddressBindingsByAddressParams extends AppScope {
  address: string;
}

export const getAddressBindings = (
  client: AcsClient,
  params: GetAddressBindingsParams,
) =>
  client.request<{ data: AddressBindingResult }>('/connect_address', {
    query: {
      appId: requireAppId(params, 'getAddressBindings'),
      address: params.addressHandler,
      isReverseResolve: false,
    },
  });

export const getAddressBindingsByAddress = (
  client: AcsClient,
  params: GetAddressBindingsByAddressParams,
) =>
  client.request<{ data: AddressBindingResult }>('/connect_address', {
    query: {
      appId: requireAppId(params, 'getAddressBindingsByAddress'),
      address: normalizeEvmAddress(params.address),
      isReverseResolve: true,
    },
  });
