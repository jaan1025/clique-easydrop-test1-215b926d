'use client';
import { useQuery } from '@tanstack/react-query';
import {
  claimQuoteQueryOptions,
  type ClaimQuoteData,
  type ClaimQuoteParams,
  type ClaimQuoteQueryKey,
} from '../../../query/public/claim-quote';
import type { QueryParameter } from '../../types/query-parameter';
import { usePublicClient } from '../../use-acs-config';

export type UseClaimQuoteParameters<TData = ClaimQuoteData> =
  ClaimQuoteParams &
    QueryParameter<ClaimQuoteData, Error, TData, ClaimQuoteQueryKey>;

/**
 * The portal-side partial-claim release quote for one allocation — see
 * `claimQuoteQueryOptions`. Requires the user's ToS signature (`sig`); gate
 * mounting on the org actually having `partialClaim` configured.
 */
export const useClaimQuote = <TData = ClaimQuoteData>(
  parameters: UseClaimQuoteParameters<TData>,
) => {
  const client = usePublicClient();
  const { query, ...params } = parameters;
  return useQuery({
    ...claimQuoteQueryOptions(client, params),
    ...query,
  });
};
