'use client';
import { useQuery } from '@tanstack/react-query';
import {
  triggerClaimQuoteQueryOptions,
  type TriggerClaimQuoteData,
  type TriggerClaimQuoteParams,
  type TriggerClaimQuoteQueryKey,
} from '../../../query/admin/trigger-claim';
import type { QueryParameter } from '../../types/query-parameter';
import { useAdminClient } from '../../use-acs-config';

export type UseTriggerClaimQuoteParameters<TData = TriggerClaimQuoteData> =
  TriggerClaimQuoteParams &
    QueryParameter<
      TriggerClaimQuoteData,
      Error,
      TData,
      TriggerClaimQuoteQueryKey
    >;

/**
 * The partial-claim release quote for one allocation — see
 * `triggerClaimQuoteQueryOptions`. Gate mounting on the org actually having
 * `partialClaim` configured; for a full-release org the quote is a redundant
 * relay round-trip.
 */
export const useTriggerClaimQuote = <TData = TriggerClaimQuoteData>(
  parameters: UseTriggerClaimQuoteParameters<TData>,
) => {
  const client = useAdminClient();
  const { query, ...params } = parameters;
  return useQuery({
    ...triggerClaimQuoteQueryOptions(client, params),
    ...query,
  });
};
