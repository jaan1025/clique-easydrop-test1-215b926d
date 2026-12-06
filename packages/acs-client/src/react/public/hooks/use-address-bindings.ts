'use client';
import type { ReadAppScope } from '../../../model';
import { useQuery } from '@tanstack/react-query';
import {
  addressBindingsQueryOptions,
  addressBindingsByAddressQueryOptions,
  type AddressBindingsData,
  type AddressBindingsQueryKey,
  type AddressBindingsByAddressQueryKey,
} from '../../../query/public/connect-address';
import type { QueryParameter } from '../../types/query-parameter';
import { usePublicClient } from '../../use-acs-config';

export type UseAddressBindingsParameters<TData = AddressBindingsData> =
  ReadAppScope & {
    addressHandler: string | undefined;
  } & QueryParameter<
      AddressBindingsData,
      Error,
      TData,
      AddressBindingsQueryKey
    >;

export const useAddressBindings = <TData = AddressBindingsData>(
  parameters: UseAddressBindingsParameters<TData>,
) => {
  const client = usePublicClient();
  const { query, ...params } = parameters;
  return useQuery({
    ...addressBindingsQueryOptions(client, params),
    ...query,
  });
};

export type UseAddressBindingsByAddressParameters<TData = AddressBindingsData> =
  ReadAppScope & {
    address: string | undefined;
  } & QueryParameter<
      AddressBindingsData,
      Error,
      TData,
      AddressBindingsByAddressQueryKey
    >;

export const useAddressBindingsByAddress = <TData = AddressBindingsData>(
  parameters: UseAddressBindingsByAddressParameters<TData>,
) => {
  const client = usePublicClient();
  const { query, ...params } = parameters;
  return useQuery({
    ...addressBindingsByAddressQueryOptions(client, params),
    ...query,
  });
};
