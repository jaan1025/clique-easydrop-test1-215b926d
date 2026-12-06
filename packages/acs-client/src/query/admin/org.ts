import type { UseMutationOptions, UseQueryOptions } from "@tanstack/react-query"

import { getAppConf } from "../../actions/admin/app-conf"
import {
  createOrg,
  listAppConfs,
  updateOrgTos,
  type CreateOrgData,
  type CreateOrgParams,
  type UpdateOrgTosParams,
} from "../../actions/admin/org"
import type { AppConf } from "../../model"
import type { AcsClient } from "../../transport"
import { acsKeys } from "../keys"

type OrgCacheScope = NonNullable<AcsClient["cacheScope"]>

const defaultCacheScopes = new WeakMap<AcsClient, string>()

const resolveCacheScope = (client: AcsClient): OrgCacheScope => {
  if (client.cacheScope) return client.cacheScope

  const existing = defaultCacheScopes.get(client)
  if (existing) return ["", existing]

  const created = crypto.randomUUID()
  defaultCacheScopes.set(client, created)
  return ["", created]
}

export type { CreateOrgData, CreateOrgParams } from "../../actions/admin/org"

export type AdminAppConfsQueryKey =
  | ReturnType<typeof acsKeys.admin.appConfList>
  | ReturnType<typeof acsKeys.admin.appConfListSignedOut>

export const listAppConfsQueryOptions = (client: AcsClient) => {
  const [baseUrl, cacheScope] = resolveCacheScope(client)
  return {
    queryKey: acsKeys.admin.appConfList(baseUrl, cacheScope),
    queryFn: (context?: { signal: AbortSignal }) => listAppConfs(client, context?.signal),
  } satisfies UseQueryOptions<AppConf[], Error, AppConf[], AdminAppConfsQueryKey>
}

export type CreateOrgVariables = CreateOrgParams

export const createOrgMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: CreateOrgVariables) => createOrg(client, variables),
    mutationKey: [...acsKeys.admin.all(), "createOrg"] as const,
    retry: false,
  }) satisfies UseMutationOptions<CreateOrgData, Error, CreateOrgVariables>

export type UpdateOrgTosData = Awaited<ReturnType<typeof updateOrgTos>>
export type UpdateOrgTosVariables = Omit<UpdateOrgTosParams, "migrationVersion">

export const updateOrgTosMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: async (variables: UpdateOrgTosVariables) => {
      const app = await getAppConf(client, variables)
      return updateOrgTos(client, { ...variables, migrationVersion: app.migrationVersion })
    },
    mutationKey: [...acsKeys.admin.all(), "updateOrgTos"] as const,
    retry: false,
  }) satisfies UseMutationOptions<UpdateOrgTosData, Error, UpdateOrgTosVariables>
