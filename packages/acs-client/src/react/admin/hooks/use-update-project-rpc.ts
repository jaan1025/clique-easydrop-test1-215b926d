"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  updateProjectRpcMutationOptions,
  type UpdateProjectRpcData,
  type UpdateProjectRpcVariables,
} from "../../../query/admin/project"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseUpdateProjectRpcParameters<TContext = unknown> = MutationParameter<
  UpdateProjectRpcData,
  Error,
  UpdateProjectRpcVariables,
  TContext
>

export const useUpdateProjectRpc = <TContext = unknown>(
  parameters: UseUpdateProjectRpcParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...updateProjectRpcMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
