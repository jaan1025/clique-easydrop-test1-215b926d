"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  saveConfigurationMutationOptions,
  type SaveConfigurationData,
} from "../../../query/admin/configuration"
import type { SaveConfigurationParams } from "../../../actions/admin/configuration"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"
import { acsKeys } from "../../../query/keys"

export type UseSaveConfigurationParameters<TContext = unknown> = MutationParameter<
  SaveConfigurationData,
  Error,
  SaveConfigurationParams,
  TContext
>

export const useSaveConfiguration = <TContext = unknown>(
  parameters: UseSaveConfigurationParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...saveConfigurationMutationOptions(client),
    ...mutation,
    retry: false,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({ queryKey: acsKeys.admin.appConf(variables.appId) })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
