"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  saveProjectDeploymentMutationOptions,
  type SaveProjectDeploymentData,
} from "../../../query/admin/project"
import type { SaveProjectDeploymentParams } from "../../../actions/admin/project"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseSaveProjectDeploymentParameters<TContext = unknown> = MutationParameter<
  SaveProjectDeploymentData,
  Error,
  SaveProjectDeploymentParams,
  TContext
>

export const useSaveProjectDeployment = <TContext = unknown>(
  parameters: UseSaveProjectDeploymentParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...saveProjectDeploymentMutationOptions(client),
    ...mutation,
    retry: false,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
