import type { DeploymentScope } from '../../../model';
import type { AcsClient } from '../../../transport';
import { postRelay } from './post-relay';

export interface AddLutAddressesParams extends DeploymentScope {
  /** Base58 Solana account addresses to add (create-or-extend, backend decides). */
  addresses: string[];
}

/**
 * Create and/or extend the deployment's Solana Address Lookup Table via the
 * relay: the backend deployer key signs and pays; on a fresh create the backend
 * also records the new address under the deployment `roles.lut`. The backend
 * extends VERBATIM (no diff) and responds as soon as the tx is SENT (not
 * confirmed) — callers must send only missing addresses and verify each call
 * landed on chain before the next one (`ensureLutCoversVia` does both).
 */
export const addLutAddresses = (
  client: AcsClient,
  params: AddLutAddressesParams,
) =>
  postRelay<{ lutAddress: string; txSig: string }>(
    client,
    '/admin/relay/lut/add-addresses',
    params,
    'addLutAddresses',
  );
