import type { ReadAppScope } from '../../model';
import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { AcsClient } from '../../transport';
import { getBatchStats } from '../../actions/admin/batch-stats';
import { acsKeys } from '../keys';
import type { BatchStat } from '../../model';

export type AdminBatchStatsQueryKey = ReturnType<
  typeof acsKeys.admin.batchStats
>;

export const batchStatsQueryOptions = (client: AcsClient, { appId }: ReadAppScope) =>
  ({
    queryKey: acsKeys.admin.batchStats(appId),
    queryFn: appId ? () => getBatchStats(client, { appId }) : skipToken,
  }) satisfies UseQueryOptions<
    BatchStat,
    Error,
    BatchStat,
    AdminBatchStatsQueryKey
  >;
