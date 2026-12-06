"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { uploadBatchMutationOptions, type UploadBatchData } from "../../../query/admin/upload"
import type { UploadBatchParams } from "../../../actions/admin/upload"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseUploadBatchParameters<TContext = unknown> = MutationParameter<
  UploadBatchData,
  Error,
  UploadBatchParams,
  TContext
>

export const useUploadBatch = <TContext = unknown>(
  parameters: UseUploadBatchParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...uploadBatchMutationOptions(client),
    ...mutation,
    retry: false,
    onSettled: async (data, error, variables, onMutateResult, context) => {
      // A lost response can follow a committed batch; refresh even on failure.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: acsKeys.admin.appConf(variables.appId) }),
        queryClient.invalidateQueries({
          queryKey: [...acsKeys.admin.allAllocations(), variables.appId],
        }),
        queryClient.invalidateQueries({ queryKey: acsKeys.admin.batchStats(variables.appId) }),
      ])
      return mutation?.onSettled?.(data, error, variables, onMutateResult, context)
    },
  })
}
