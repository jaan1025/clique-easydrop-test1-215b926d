"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  deleteProjectMutationOptions,
  type DeleteProjectData,
  type DeleteProjectVariables,
} from "../../../query/admin/project"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseDeleteProjectParameters<TContext = unknown> = MutationParameter<
  DeleteProjectData,
  Error,
  DeleteProjectVariables,
  TContext
>

export const useDeleteProject = <TContext = unknown>(
  parameters: UseDeleteProjectParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...deleteProjectMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
