'use client';
import type { ReadAppScope } from '../../../model';
import { useQuery } from '@tanstack/react-query';
import {
  batchStatsQueryOptions,
  type AdminBatchStatsQueryKey,
} from '../../../query/admin/batch-stats';
import type { BatchStat } from '../../../model';
import type { QueryParameter } from '../../types/query-parameter';
import { useAdminClient } from '../../use-acs-config';

export const useBatchStats = <TData = BatchStat>(
  parameters: ReadAppScope &
    QueryParameter<BatchStat, Error, TData, AdminBatchStatsQueryKey>,
) => {
  const client = useAdminClient();
  return useQuery({
    ...batchStatsQueryOptions(client, parameters),
    ...parameters.query,
  });
};
