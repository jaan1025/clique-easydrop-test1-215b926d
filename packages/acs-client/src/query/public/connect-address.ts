import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import {
  getAddressBindings,
  getAddressBindingsByAddress,
} from '../../actions/public/connect-address';
import { acsKeys } from '../keys';
import { normalizeEvmAddress } from '../../model';
import type { AddressBindingResult } from '../../model';

export type AddressBindingsData = { data: AddressBindingResult };

export type AddressBindingsQueryKey = ReturnType<
  typeof acsKeys.public.addressBindings
>;

export type AddressBindingsByAddressQueryKey = ReturnType<
  typeof acsKeys.public.addressBindingsByAddress
>;

export const addressBindingsQueryOptions = (
  client: AcsClient,
  params: ReadAppScope & { addressHandler: string | undefined },
) => {
  const { appId, addressHandler } = params;
  return {
    queryKey: acsKeys.public.addressBindings({
      appId,
      addressHandler,
    }),
    queryFn:
      appId && addressHandler
        ? () =>
            getAddressBindings(client, { appId, addressHandler })
        : skipToken,
  } satisfies UseQueryOptions<
    AddressBindingsData,
    Error,
    AddressBindingsData,
    AddressBindingsQueryKey
  >;
};

export const addressBindingsByAddressQueryOptions = (
  client: AcsClient,
  params: ReadAppScope & { address: string | undefined },
) => {
  const { appId } = params;
  const address = normalizeEvmAddress(params.address);
  return {
    queryKey: acsKeys.public.addressBindingsByAddress({
      appId,
      address,
    }),
    queryFn:
      appId && address
        ? () =>
            getAddressBindingsByAddress(client, {
              appId,
              address,
            })
        : skipToken,
  } satisfies UseQueryOptions<
    AddressBindingsData,
    Error,
    AddressBindingsData,
    AddressBindingsByAddressQueryKey
  >;
};
