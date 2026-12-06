import type { AppScope, TxHistoryQueryParams, TxHistoryResponse } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"

export const getTxHistory = (client: AcsClient, params: TxHistoryQueryParams & AppScope) =>
  client.request<TxHistoryResponse>(`/admin/history/${requireAppId(params, "getTxHistory")}`, {
    query: {
      limit: params.limit,
      offset: params.offset,
      txType: params.txType,
      status: params.status,
      chainId: params.chainId,
      txHash: params.txHash,
      iss: params.iss,
    },
  })
