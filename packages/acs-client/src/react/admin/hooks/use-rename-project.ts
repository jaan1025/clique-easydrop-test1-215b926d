"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  renameProjectMutationOptions,
  type RenameProjectData,
  type RenameProjectVariables,
} from "../../../query/admin/project"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseRenameProjectParameters<TContext = unknown> = MutationParameter<
  RenameProjectData,
  Error,
  RenameProjectVariables,
  TContext
>

export const useRenameProject = <TContext = unknown>(
  parameters: UseRenameProjectParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...renameProjectMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
