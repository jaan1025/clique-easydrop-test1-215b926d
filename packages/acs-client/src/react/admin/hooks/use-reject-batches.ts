"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  rejectBatchesMutationOptions,
  type RejectBatchesData,
  type RejectBatchesVariables,
} from "../../../query/admin/batch"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseRejectBatchesParameters<TContext = unknown> = MutationParameter<
  RejectBatchesData,
  Error,
  RejectBatchesVariables,
  TContext
>

export const useRejectBatches = <TContext = unknown>(
  parameters: UseRejectBatchesParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...rejectBatchesMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
