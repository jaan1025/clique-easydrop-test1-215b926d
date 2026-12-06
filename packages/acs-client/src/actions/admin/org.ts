import type { AppScope } from "../../model"
import type { AppConf } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"

export const listAppConfs = (client: AcsClient, signal?: AbortSignal): Promise<AppConf[]> =>
  signal
    ? client.request<AppConf[]>("/admin/app_conf", { signal })
    : client.request<AppConf[]>("/admin/app_conf")

export interface CreateOrgParams {
  displayName: string
  tosMessage: string
}

export interface CreateOrgData {
  appId: string
  migrationVersion: number
}

export const createOrg = (client: AcsClient, params: CreateOrgParams): Promise<CreateOrgData> =>
  client.request<CreateOrgData>("/admin/org/create", {
    method: "POST",
    body: params,
  })

export interface UpdateOrgTosParams extends AppScope {
  tosMessage: string
  migrationVersion: number
}

export const updateOrgTos = (client: AcsClient, params: UpdateOrgTosParams) =>
  client.request<{ migrationVersion: number }>("/admin/org/tos", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "updateOrgTos") },
  })
