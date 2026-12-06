'use client';
import type { ReadAppScope } from '../../../model';
import { useQuery } from '@tanstack/react-query';
import {
  relayersQueryOptions,
  type AdminRelayersQueryKey,
} from '../../../query/admin/relayer';
import type { RelayerResponse } from '../../../model';
import type { QueryParameter } from '../../types/query-parameter';
import { useAdminClient } from '../../use-acs-config';

export const useRelayers = <TData = RelayerResponse[]>(
  parameters: ReadAppScope &
    QueryParameter<RelayerResponse[], Error, TData, AdminRelayersQueryKey>,
) => {
  const client = useAdminClient();
  return useQuery({
    ...relayersQueryOptions(client, parameters),
    ...parameters.query,
  });
};
