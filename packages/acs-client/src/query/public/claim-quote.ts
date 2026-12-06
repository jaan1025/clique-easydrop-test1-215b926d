import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { WalletSet } from '../../model';
import type { AcsClient } from '../../transport';
import { quoteClaimData } from '../../actions/public/claim';
import { acsKeys } from '../keys';

export type ClaimQuoteData = Awaited<ReturnType<typeof quoteClaimData>>;
export type ClaimQuoteQueryKey = ReturnType<typeof acsKeys.public.claimQuote>;

/** Quote lookup identity + the ToS auth it rides on (query self-skips while any is missing). */
export interface ClaimQuoteParams extends ReadAppScope {
  deploymentId: string | undefined;
  batch: string | undefined;
  addressHandler: string | undefined;
  walletSet?: WalletSet;
  recipient?: string;
  /** The user's ToS wallet signature — the backend verifies it BEFORE quoting. */
  sig: string | undefined;
}

/**
 * The portal-side partial-claim release quote (`POST /claim` WITHOUT `extra` —
 * no relay signature is produced). `staleTime: 0` on purpose: the provider's
 * release cap moves on its own clock. Mount only after ToS signing and only for
 * orgs with `partialClaim` configured — for a full-release org the quote is a
 * redundant round-trip.
 */
export const claimQuoteQueryOptions = (
  client: AcsClient,
  params: ClaimQuoteParams,
) => {
  const { appId, deploymentId, batch, addressHandler, sig, walletSet, recipient } =
    params;
  return {
    queryKey: acsKeys.public.claimQuote(appId, {
      deploymentId,
      batch,
      addressHandler,
      walletSet,
      recipient,
    }),
    queryFn: appId && deploymentId && batch && addressHandler && sig
      ? () =>
          quoteClaimData(client, {
            appId,
            deploymentId,
            batch,
            addressHandler,
            sig,
            walletSet,
          })
      : skipToken,
    staleTime: 0,
  } satisfies UseQueryOptions<
    ClaimQuoteData,
    Error,
    ClaimQuoteData,
    ClaimQuoteQueryKey
  >;
};
