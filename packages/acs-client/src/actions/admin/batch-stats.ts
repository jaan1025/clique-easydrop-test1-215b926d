import type { AppScope, BatchStat } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"

export const getBatchStats = (client: AcsClient, params: AppScope): Promise<BatchStat> =>
  client.request<BatchStat>(`/admin/stats/${requireAppId(params, "getBatchStats")}`)
