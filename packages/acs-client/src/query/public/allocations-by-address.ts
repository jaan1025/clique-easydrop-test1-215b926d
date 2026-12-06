import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import { getAllocationsByAddress } from '../../actions/public/allocations-by-address';
import { acsKeys } from '../keys';
import type { Allocation } from '../../model';
import { normalizeEvmAddress } from '../../model';

/**
 * Transformed view of allocations for an address or handler:
 * - `byBatch` — quick lookup by batch id
 * - `batches` — ordered list of batch ids in the result
 * - `totalAllocation` — sum of all `allocation` strings as a bigint
 */
export interface AllocationsByAddress {
  byBatch: Record<string, Allocation>;
  batches: string[];
  totalAllocation: bigint;
}

export type AllocationsByAddressQueryKey = ReturnType<
  typeof acsKeys.public.allocationsByAddress
>;

export const allocationsByAddressQueryOptions = (
  client: AcsClient,
  params: ReadAppScope & {
    address: string | undefined;
    isBoundAddress?: boolean;
    sig?: string;
    deploymentId: string | undefined;
  },
) => {
  const isBoundAddress = params.isBoundAddress ?? false;
  const { appId } = params;
  const address = isBoundAddress
    ? normalizeEvmAddress(params.address)
    : params.address;
  const deployment = params.deploymentId;
  return {
    queryKey: acsKeys.public.allocationsByAddress({
      appId,
      deployment: deployment ?? '',
      address,
      isBoundAddress,
    }),
    queryFn:
      appId && address && deployment
        ? async (): Promise<AllocationsByAddress> => {
            const data =
              (await getAllocationsByAddress(client, {
                appId,
                address,
                isBoundAddress,
                sig: params.sig,
                deploymentId: deployment,
              })) || [];

            const totalAllocation = data.reduce(
              (acc, res) => acc + BigInt(res?.allocation ?? '0'),
              BigInt(0),
            );

            const batches = data.map(item => item.batch);

            return {
              byBatch: data.reduce(
                (acc, item) => {
                  acc[item.batch] = item;
                  return acc;
                },
                {} as Record<string, Allocation>,
              ),
              batches,
              totalAllocation,
            };
          }
        : skipToken,
    staleTime: 1000 * 60,
  } satisfies UseQueryOptions<
    AllocationsByAddress,
    Error,
    AllocationsByAddress,
    AllocationsByAddressQueryKey
  >;
};
