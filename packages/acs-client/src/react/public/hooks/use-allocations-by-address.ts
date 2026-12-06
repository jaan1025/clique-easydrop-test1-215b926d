'use client';
import type { ReadAppScope } from '../../../model';
import { useQuery } from '@tanstack/react-query';
import {
  allocationsByAddressQueryOptions,
  type AllocationsByAddress,
  type AllocationsByAddressQueryKey,
} from '../../../query/public/allocations-by-address';
import type { QueryParameter } from '../../types/query-parameter';
import { usePublicClient } from '../../use-acs-config';

export type UseAllocationsByAddressParameters<TData = AllocationsByAddress> =
  ReadAppScope & {
    address: string | undefined;
    isBoundAddress?: boolean;
    sig?: string;
    deploymentId: string | undefined;
  } & QueryParameter<
      AllocationsByAddress,
      Error,
      TData,
      AllocationsByAddressQueryKey
    >;

export const useAllocationsByAddress = <TData = AllocationsByAddress>(
  parameters: UseAllocationsByAddressParameters<TData>,
) => {
  const client = usePublicClient();
  const { query, ...params } = parameters;
  return useQuery({
    ...allocationsByAddressQueryOptions(client, params),
    ...query,
  });
};
