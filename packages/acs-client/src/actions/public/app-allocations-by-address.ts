import type { AppScope } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId } from '../../transport';
import { normalizeEvmAddress, type Allocation } from '../../model';

export interface GetAppAllocationsByAddressParams extends AppScope {
  address: string;
  isBoundAddress?: boolean;
  /**
   * ToS signature, required only for **gated** apps (`AppConf.gated === true`),
   * which also need a `deploymentId` for the backend's TOS check. Non-gated apps
   * ignore both.
   */
  sig?: string;
  /** Required by the backend's gated-app TOS check only. App-wide reads omit it. */
  deploymentId?: string;
}

/**
 * Public endpoint: returns allocations for the supplied address or handler
 * across the app when deploymentId is omitted. Returns a flat
 * `Allocation[]`. Supplying deploymentId scopes results to that deployment's
 * batches and is also required for gated-app ToS verification.
 */
export const getAppAllocationsByAddress = async (
  client: AcsClient,
  params: GetAppAllocationsByAddressParams,
): Promise<Allocation[]> => {
  const res = await client.request<{ data: Allocation[] }>('/allocations', {
    method: 'POST',
    body: {
      appId: requireAppId(params, 'getAppAllocationsByAddress'),
      // Optional deployment scope; gated apps also require it for the ToS check.
      deployment: params.deploymentId,
      address: params.isBoundAddress
        ? normalizeEvmAddress(params.address)
        : params.address,
      isBoundAddress: params.isBoundAddress,
      sig: params.sig,
    },
  });
  return res.data ?? [];
};
