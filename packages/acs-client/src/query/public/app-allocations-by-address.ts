import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import { getAppAllocationsByAddress } from '../../actions/public/app-allocations-by-address';
import { acsKeys } from '../keys';
import type { Allocation } from '../../model';
import { normalizeEvmAddress } from '../../model';

export type AppAllocationsByAddressQueryKey = ReturnType<
  typeof acsKeys.public.appAllocationsByAddress
>;

/** App-wide by default; an explicit deployment filters results and authorizes gated reads. */
export const appAllocationsByAddressQueryOptions = (
  client: AcsClient,
  params: ReadAppScope & {
    address: string | undefined;
    isBoundAddress?: boolean;
    sig?: string;
    deploymentId?: string;
  },
) => {
  const { appId } = params;
  const address = params.isBoundAddress
    ? normalizeEvmAddress(params.address)
    : params.address;
  return {
    queryKey: acsKeys.public.appAllocationsByAddress({
      appId,
      address,
      deployment: params.deploymentId,
      isBoundAddress: params.isBoundAddress,
    }),
    queryFn:
      appId && address
        ? (): Promise<Allocation[]> =>
            getAppAllocationsByAddress(client, {
              appId,
              address,
              isBoundAddress: params.isBoundAddress,
              sig: params.sig,
              deploymentId: params.deploymentId,
            })
        : skipToken,
    staleTime: 1000 * 60,
  } satisfies UseQueryOptions<
    Allocation[],
    Error,
    Allocation[],
    AppAllocationsByAddressQueryKey
  >;
};
