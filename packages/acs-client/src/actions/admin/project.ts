import type { AppScope, DeploymentScope } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"

export interface RenameProjectParams extends DeploymentScope {
  displayName: string
  migrationVersion: number
}

export const renameProject = (client: AcsClient, params: RenameProjectParams) =>
  client.request<{ migrationVersion: number }>("/admin/project/rename", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "renameProject") },
  })

export interface UpdateProjectRpcParams extends DeploymentScope {
  rpcUrl: string
  migrationVersion: number
}

export const updateProjectRpc = (client: AcsClient, params: UpdateProjectRpcParams) =>
  client.request<{ migrationVersion: number }>("/admin/project/rpc", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "updateProjectRpc") },
  })

export interface DeleteProjectParams extends DeploymentScope {
  migrationVersion: number
}

export const deleteProject = (client: AcsClient, params: DeleteProjectParams) =>
  client.request<{ migrationVersion: number }>("/admin/project/delete", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "deleteProject") },
  })

export interface CreateProjectParams extends AppScope {
  displayName: string
  chainId: string
  rpcUrl: string
  tokenAddress: string
  vaultAddress: string
  isWrappedToken: boolean
  dynamicRecipient: boolean
  type: "airdrop" | "vesting"
  description?: string
}

export interface CreateProjectResponse {
  deploymentId: string
  roles: { deployer: string; projectAdmin: string; signer: string }
  migrationVersion: number
}

export const createProject = (client: AcsClient, params: CreateProjectParams) =>
  client.request<CreateProjectResponse>("/admin/project/create", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "createProject") },
  })

export interface SaveProjectDeploymentParams extends DeploymentScope {
  contractAddress: string
}

export const saveProjectDeployment = (client: AcsClient, params: SaveProjectDeploymentParams) =>
  client.request<{ migrationVersion: number }>("/callback/project/deploy", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "saveProjectDeployment") },
  })
