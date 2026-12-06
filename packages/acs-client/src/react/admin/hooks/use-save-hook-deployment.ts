"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  saveHookDeploymentMutationOptions,
  type SaveHookDeploymentData,
  type SaveHookDeploymentVariables,
} from "../../../query/admin/hook-deployment"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseSaveHookDeploymentParameters<TContext = unknown> = MutationParameter<
  SaveHookDeploymentData,
  Error,
  SaveHookDeploymentVariables,
  TContext
>

export const useSaveHookDeployment = <TContext = unknown>(
  parameters: UseSaveHookDeploymentParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...saveHookDeploymentMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
