import type { DeploymentScope } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId, requireDeployment } from '../../transport';
import { normalizeEvmAddress, type Allocation } from '../../model';

export interface GetAllocationsByAddressParams extends DeploymentScope {
  address: string;
  isBoundAddress?: boolean;
  sig?: string;
}

/**
 * Public endpoint: returns allocations for the supplied address or handler
 * across batches in the deployment (one row per batch). The merkle proof in
 * `extra.proof` allows the wallet to construct an on-chain claim. Backend: `handle_allocations`
 * at `/allocations`.
 */
export const getAllocationsByAddress = async (
  client: AcsClient,
  params: GetAllocationsByAddressParams,
): Promise<Allocation[]> => {
  const deployment = requireDeployment(params, 'getAllocationsByAddress');
  const res = await client.request<{ data: Allocation[] }>('/allocations', {
    method: 'POST',
    body: {
      appId: requireAppId(params, 'getAllocationsByAddress'),
      deployment,
      address: params.isBoundAddress
        ? normalizeEvmAddress(params.address)
        : params.address,
      isBoundAddress: params.isBoundAddress,
      sig: params.sig,
    },
  });
  return res.data ?? [];
};

interface AllocationScope extends DeploymentScope {
  batch: string;
  sig?: string;
}

export interface GetAllocationParams extends AllocationScope {
  addressHandler: string;
}

export interface GetBoundAddressAllocationParams extends AllocationScope {
  address: string;
}

/** Look up a batch by its exact handler; no address normalization or binding resolution. */
export const getAllocation = async (
  client: AcsClient,
  params: GetAllocationParams,
): Promise<Allocation | null> => {
  const { appId, batch, addressHandler, sig, deploymentId } = params;
  const allocations = await getAllocationsByAddress(client, {
    appId,
    address: addressHandler,
    isBoundAddress: false,
    sig,
    deploymentId,
  });
  return allocations.find(item => item.batch === batch) ?? null;
};

/** Resolve the receiving wallet's bound handler, then select its allocation in the batch. */
export const getBoundAddressAllocation = async (
  client: AcsClient,
  params: GetBoundAddressAllocationParams,
): Promise<Allocation | null> => {
  const { appId, batch, address, sig, deploymentId } = params;
  const allocations = await getAllocationsByAddress(client, {
    appId,
    address,
    isBoundAddress: true,
    sig,
    deploymentId,
  });
  return allocations.find(item => item.batch === batch) ?? null;
};
