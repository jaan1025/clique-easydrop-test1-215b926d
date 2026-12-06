import type { ReadAppScope } from '../../model';
import {
  skipToken,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import {
  deleteAllocation,
  getAllocations,
  type DeleteAllocationParams,
} from '../../actions/admin/allocations';
import { acsKeys } from '../keys';
import type { AllocationQueryParams, AllocationResponse } from '../../model';

export type AdminAllocationsQueryKey = ReturnType<
  typeof acsKeys.admin.allocations
>;

export const allocationsQueryOptions = (
  client: AcsClient,
  params: AllocationQueryParams & ReadAppScope,
) => {
  const { appId, ...filters } = params;
  return {
    queryKey: acsKeys.admin.allocations(appId, filters),
    queryFn: appId ? () => getAllocations(client, { ...filters, appId }) : skipToken,
  } satisfies UseQueryOptions<
    AllocationResponse,
    Error,
    AllocationResponse,
    AdminAllocationsQueryKey
  >;
};

export const deleteAllocationMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: DeleteAllocationParams) =>
      deleteAllocation(client, variables),
    mutationKey: [...acsKeys.admin.all(), 'deleteAllocation'] as const,
  }) satisfies UseMutationOptions<void, Error, DeleteAllocationParams>;
