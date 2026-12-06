"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { createProjectMutationOptions, type CreateProjectData } from "../../../query/admin/project"
import { acsKeys } from "../../../query/keys"
import type { CreateProjectParams } from "../../../actions/admin/project"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseCreateProjectParameters<TContext = unknown> = MutationParameter<
  CreateProjectData,
  Error,
  CreateProjectParams,
  TContext
>

export const useCreateProject = <TContext = unknown>(
  parameters: UseCreateProjectParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...createProjectMutationOptions(client),
    ...mutation,
    // Creation has no idempotency key; a failed response may follow a committed project.
    retry: false,
    onSettled: async (data, error, variables, onMutateResult, context) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: acsKeys.admin.appConf(variables.appId),
          refetchType: "all",
        }),
        queryClient.invalidateQueries({
          queryKey: acsKeys.admin.relayers(variables.appId),
          refetchType: "all",
        }),
      ])
      return mutation?.onSettled?.(data, error, variables, onMutateResult, context)
    },
  })
}
