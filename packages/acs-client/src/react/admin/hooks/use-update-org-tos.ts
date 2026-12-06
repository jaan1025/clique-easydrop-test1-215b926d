"use client"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  updateOrgTosMutationOptions,
  type UpdateOrgTosData,
  type UpdateOrgTosVariables,
} from "../../../query/admin/org"
import { acsKeys } from "../../../query/keys"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseUpdateOrgTosParameters<TContext = unknown> = MutationParameter<
  UpdateOrgTosData,
  Error,
  UpdateOrgTosVariables,
  TContext
>

export const useUpdateOrgTos = <TContext = unknown>(
  parameters: UseUpdateOrgTosParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    ...updateOrgTosMutationOptions(client),
    ...mutation,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: acsKeys.admin.appConf(variables.appId),
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
