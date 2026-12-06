import type { UseMutationOptions } from "@tanstack/react-query"
import type { AcsClient } from "../../transport"
import { acsKeys } from "../keys"
import {
  approveBatches,
  type ApproveBatchesParams,
  rejectBatches,
  type RejectBatchesParams,
  configureBatches,
  type ConfigureBatchesParams,
} from "../../actions/admin/batch"

// Preserve the caller's snapshot version; refreshing it here would authorize stale batch data.
export type ApproveBatchesData = Awaited<ReturnType<typeof approveBatches>>
export type ApproveBatchesVariables = ApproveBatchesParams

export const approveBatchesMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: ApproveBatchesVariables) => approveBatches(client, variables),
    mutationKey: [...acsKeys.admin.all(), "approveBatches"] as const,
    retry: false,
  }) satisfies UseMutationOptions<ApproveBatchesData, Error, ApproveBatchesVariables>

export type RejectBatchesData = Awaited<ReturnType<typeof rejectBatches>>
export type RejectBatchesVariables = RejectBatchesParams

export const rejectBatchesMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: RejectBatchesVariables) => rejectBatches(client, variables),
    mutationKey: [...acsKeys.admin.all(), "rejectBatches"] as const,
    retry: false,
  }) satisfies UseMutationOptions<RejectBatchesData, Error, RejectBatchesVariables>

export type ConfigureBatchesData = Awaited<ReturnType<typeof configureBatches>>
export type ConfigureBatchesVariables = ConfigureBatchesParams

export const configureBatchesMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: ConfigureBatchesVariables) => configureBatches(client, variables),
    mutationKey: [...acsKeys.admin.all(), "configureBatches"] as const,
    retry: false,
  }) satisfies UseMutationOptions<ConfigureBatchesData, Error, ConfigureBatchesVariables>
