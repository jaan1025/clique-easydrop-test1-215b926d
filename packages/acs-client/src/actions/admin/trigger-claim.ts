import type { DeploymentScope } from '../../model';
import type { WalletSet } from '../../model';
import type { AcsClient } from '../../transport';
import { requireAppId, requireDeployment } from '../../transport';

export interface TriggerClaimParams extends DeploymentScope {
  batch: string;
  addressHandler: string;
  walletSet?: WalletSet;
  extra: string;
}

export interface QuoteTriggerClaimParams extends DeploymentScope {
  batch: string;
  addressHandler: string;
  walletSet?: WalletSet;
}

/** Wire response — `sig` is `null` when the backend ran in quote mode (no `extra`). */
interface TriggerClaimWire {
  released: string;
  sig: `0x${string}` | null;
}

/**
 * Quote mode of `/admin/trigger_claim`: posting WITHOUT `extra` makes the
 * backend run `check_release` (the org's `partialClaim` provider) and return the
 * cumulative `released` cap without a signature. It may emit backend events;
 * quote calls must not be used as read-only verification probes.
 */
export const quoteTriggerClaim = async (
  client: AcsClient,
  params: QuoteTriggerClaimParams,
): Promise<{ released: string }> => {
  const deployment = requireDeployment(params, 'quoteTriggerClaim');
  const { released } = await client.request<TriggerClaimWire>(
    '/admin/trigger_claim',
    {
      method: 'POST',
      body: {
        appId: requireAppId(params, 'quoteTriggerClaim'),
        deployment,
        batch: params.batch,
        addressHandler: params.addressHandler,
        walletSet: params.walletSet,
      },
    },
  );
  return { released };
};

export const triggerClaim = async (
  client: AcsClient,
  params: TriggerClaimParams,
) => {
  const deployment = requireDeployment(params, 'triggerClaim');
  const { released, sig } = await client.request<TriggerClaimWire>(
    '/admin/trigger_claim',
    {
      method: 'POST',
      body: {
        appId: requireAppId(params, 'triggerClaim'),
        deployment,
        batch: params.batch,
        addressHandler: params.addressHandler,
        walletSet: params.walletSet,
        extra: params.extra,
      },
    },
  );
  // The wire types `sig` as nullable (quote mode); a sign call must never
  // accept that shape silently — the on-chain claim would be unfundable.
  if (!sig) throw new Error('Relay returned no signature for the claim.');
  return { released, sig };
};
