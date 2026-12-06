"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  configureBatchesMutationOptions,
  type ConfigureBatchesData,
  type ConfigureBatchesVariables,
} from "../../../query/admin/batch"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseConfigureBatchesParameters<TContext = unknown> = MutationParameter<
  ConfigureBatchesData,
  Error,
  ConfigureBatchesVariables,
  TContext
>

export const useConfigureBatches = <TContext = unknown>(
  parameters: UseConfigureBatchesParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...configureBatchesMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
