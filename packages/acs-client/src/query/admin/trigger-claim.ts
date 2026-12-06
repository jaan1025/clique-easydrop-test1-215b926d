import type { ReadAppScope } from '../../model';
import {
  skipToken,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import type { WalletSet } from '../../model';
import type { AcsClient } from '../../transport';
import {
  quoteTriggerClaim,
  triggerClaim,
  type TriggerClaimParams,
} from '../../actions/admin/trigger-claim';
import { acsKeys } from '../keys';

export type TriggerClaimData = Awaited<ReturnType<typeof triggerClaim>>;

export const triggerClaimMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: TriggerClaimParams) =>
      triggerClaim(client, variables),
    mutationKey: [...acsKeys.admin.all(), 'triggerClaim'] as const,
  }) satisfies UseMutationOptions<TriggerClaimData, Error, TriggerClaimParams>;

export type TriggerClaimQuoteData = Awaited<
  ReturnType<typeof quoteTriggerClaim>
>;
export type TriggerClaimQuoteQueryKey = ReturnType<
  typeof acsKeys.admin.triggerClaimQuote
>;

/** Quote lookup identity — fields may be undefined while the caller resolves them (query self-skips). */
export interface TriggerClaimQuoteParams extends ReadAppScope {
  deploymentId: string | undefined;
  batch: string | undefined;
  addressHandler: string | undefined;
  walletSet?: WalletSet;
  /** Resolved wallet partitions quotes after a binding changes. */
  recipient?: string;
}

/**
 * The partial-claim release quote (`/admin/trigger_claim` WITHOUT `extra`). `staleTime: 0` on purpose: the provider's
 * release cap moves on its own clock, and a stale figure here mis-sizes what
 * the admin believes a trigger will deliver.
 */
export const triggerClaimQuoteQueryOptions = (
  client: AcsClient,
  params: TriggerClaimQuoteParams,
) => {
  const { appId, deploymentId, batch, addressHandler, walletSet, recipient } = params;
  return {
    queryKey: acsKeys.admin.triggerClaimQuote(appId, {
      deploymentId,
      batch,
      addressHandler,
      walletSet,
      recipient,
    }),
    queryFn: appId && deploymentId && batch && addressHandler
      ? () =>
          quoteTriggerClaim(client, {
            appId,
            deploymentId,
            batch,
            addressHandler,
            walletSet,
          })
      : skipToken,
    staleTime: 0,
  } satisfies UseQueryOptions<
    TriggerClaimQuoteData,
    Error,
    TriggerClaimQuoteData,
    TriggerClaimQuoteQueryKey
  >;
};
