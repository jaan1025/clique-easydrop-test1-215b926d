"use client"
import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  createOrgMutationOptions,
  listAppConfsQueryOptions,
  type AdminAppConfsQueryKey,
  type CreateOrgData,
  type CreateOrgVariables,
} from "../../../query/admin/org"
import { acsKeys } from "../../../query/keys"
import type { AppConf } from "../../../model"
import type { AcsClient } from "../../../transport"
import type { MutationParameter } from "../../types/mutation-parameter"
import type { QueryParameter } from "../../types/query-parameter"
import { useAcsConfig } from "../../use-acs-config"

export type UseListAppConfsParameters<TData = AppConf[]> =
  QueryParameter<AppConf[], Error, TData, AdminAppConfsQueryKey>

export const useListAppConfs = <TData = AppConf[]>(
  parameters: UseListAppConfsParameters<TData> = {},
) => {
  const config = useAcsConfig()
  const client = config.hasAdmin ? config.getClient("admin") : undefined
  const query = parameters.query
  const enabled = client ? (query?.enabled ?? true) : false
  return useQuery({
    ...(client
      ? listAppConfsQueryOptions(client)
      : {
          queryKey: acsKeys.admin.appConfListSignedOut(),
          queryFn: skipToken,
          enabled: false,
        }),
    ...query,
    enabled,
  })
}

export type UseCreateOrgParameters<TContext = unknown> =
  MutationParameter<CreateOrgData, Error, CreateOrgVariables, TContext>

const requireAdminClient = (client: AcsClient | undefined): AcsClient => {
  if (!client) {
    throw new Error("useCreateOrg requires an admin client.")
  }
  return client
}

export const useCreateOrg = <TContext = unknown>(
  parameters: UseCreateOrgParameters<TContext> = {},
) => {
  const config = useAcsConfig()
  const client = config.hasAdmin ? config.getClient("admin") : undefined
  const queryClient = useQueryClient()
  const { mutation } = parameters
  return useMutation({
    mutationFn: (variables: CreateOrgVariables) =>
      createOrgMutationOptions(requireAdminClient(client)).mutationFn(variables),
    mutationKey: [...acsKeys.admin.all(), "createOrg"] as const,
    ...mutation,
    retry: false,
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({
        queryKey: listAppConfsQueryOptions(requireAdminClient(client)).queryKey,
        exact: true,
      })
      return mutation?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}
