'use client';
import type { ReadAppScope } from '../../../model';
import { useQuery } from '@tanstack/react-query';
import {
  appAllocationsByAddressQueryOptions,
  type AppAllocationsByAddressQueryKey,
} from '../../../query/public/app-allocations-by-address';
import type { Allocation } from '../../../model';
import type { QueryParameter } from '../../types/query-parameter';
import { usePublicClient } from '../../use-acs-config';

export type UseAppAllocationsByAddressParameters<TData = Allocation[]> =
  ReadAppScope & {
    address: string | undefined;
    isBoundAddress?: boolean;
    /** Gated-app only (Slice 05). Non-gated apps leave these unset. */
    sig?: string;
    deploymentId?: string;
  } & QueryParameter<
      Allocation[],
      Error,
      TData,
      AppAllocationsByAddressQueryKey
    >;

/**
 * Fetches allocations for an address or handler across the app by default.
 * An optional deployment filters the flat `Allocation[]` result.
 */
export const useAppAllocationsByAddress = <TData = Allocation[]>(
  parameters: UseAppAllocationsByAddressParameters<TData>,
) => {
  const client = usePublicClient();
  const { query, ...params } = parameters;
  return useQuery({
    ...appAllocationsByAddressQueryOptions(client, params),
    ...query,
  });
};
