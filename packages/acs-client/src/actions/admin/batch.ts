import type { AppScope } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"

export interface ApproveBatchesParams extends AppScope {
  batches: { deploymentId: string; batchId: string }[]
  migrationVersion: number
}

export const approveBatches = (client: AcsClient, params: ApproveBatchesParams) =>
  client.request<{ migrationVersion: number }>("/admin/batch/approve", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "approveBatches") },
  })

export interface RejectBatchesParams extends AppScope {
  batches: { deploymentId: string; batchId: string }[]
  migrationVersion: number
}

export const rejectBatches = (client: AcsClient, params: RejectBatchesParams) =>
  client.request<{ migrationVersion: number }>("/admin/batch/reject", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "rejectBatches") },
  })

export interface ConfigureBatchesParams extends AppScope {
  changes: { deploymentId: string; batchId: string; configurationIds: string[] }[]
  migrationVersion: number
}

export const configureBatches = (client: AcsClient, params: ConfigureBatchesParams) =>
  client.request<{ migrationVersion: number }>("/admin/batch/configuration", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "configureBatches") },
  })
