import type { DeploymentScope } from "../../model"
import { requireAppId, type AcsClient } from "../../transport"

export interface SaveHookDeploymentParams extends DeploymentScope {
  hookType: "transferHook" | "lockHook" | "linearPenaltyHook"
  contractAddress: string
}

export const saveHookDeployment = (client: AcsClient, params: SaveHookDeploymentParams) =>
  client.request<{ migrationVersion: number }>("/callback/hook/deploy", {
    method: "POST",
    body: { ...params, appId: requireAppId(params, "saveHookDeployment") },
  })
