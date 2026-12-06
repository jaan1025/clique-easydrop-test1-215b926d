import type { DeploymentScope } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"
import type {
  ConfigurationRecord,
  StoredConfigurationRecord,
  ConfigurationTransaction,
} from "../../model"

export interface SubmitConfigurationParams extends ConfigurationRecord, DeploymentScope {
  configurationId: string
  migrationVersion?: number
  before?: StoredConfigurationRecord
}

export interface SubmitConfigurationResponse {
  configurationId: string
  configurationHash: `0x${string}`
  transactions: ConfigurationTransaction[]
  txHash?: string
}

export const submitConfiguration = (client: AcsClient, params: SubmitConfigurationParams) =>
  client.request<SubmitConfigurationResponse>("/admin/configuration/create", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "submitConfiguration") },
  })

export interface SaveConfigurationParams extends Partial<ConfigurationRecord>, DeploymentScope {
  configurationId: string
  migrationVersion: number
  before?: StoredConfigurationRecord
}

export const saveConfiguration = (client: AcsClient, params: SaveConfigurationParams) =>
  client.request<{ configurationId: string; migrationVersion: number }>(
    "/callback/configuration/create",
    {
      method: "POST",
      body: { ...params, appId: requireAppId(params, "saveConfiguration") },
    },
  )
