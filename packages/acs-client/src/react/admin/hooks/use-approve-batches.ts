"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  approveBatchesMutationOptions,
  type ApproveBatchesData,
  type ApproveBatchesVariables,
} from "../../../query/admin/batch"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseApproveBatchesParameters<TContext = unknown> = MutationParameter<
  ApproveBatchesData,
  Error,
  ApproveBatchesVariables,
  TContext
>

export const useApproveBatches = <TContext = unknown>(
  parameters: UseApproveBatchesParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...approveBatchesMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
