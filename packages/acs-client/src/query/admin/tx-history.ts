import { skipToken, type UseQueryOptions } from '@tanstack/react-query';
import type { ReadAppScope, TxHistoryQueryParams, TxHistoryResponse } from '../../model';
import type { AcsClient } from '../../transport';
import { getTxHistory } from '../../actions/admin/tx-history';
import { acsKeys } from '../keys';

export type AdminTxHistoryQueryKey = ReturnType<typeof acsKeys.admin.txHistory>;

export const txHistoryQueryOptions = (
  client: AcsClient,
  { appId, ...filters }: TxHistoryQueryParams & ReadAppScope,
) => ({
  queryKey: acsKeys.admin.txHistory(appId, filters),
  queryFn: appId ? () => getTxHistory(client, { ...filters, appId }) : skipToken,
}) satisfies UseQueryOptions<TxHistoryResponse, Error, TxHistoryResponse, AdminTxHistoryQueryKey>;
