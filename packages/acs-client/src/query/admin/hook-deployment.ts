import type { UseMutationOptions } from "@tanstack/react-query"
import type { AcsClient } from "../../transport"
import { acsKeys } from "../keys"
import {
  saveHookDeployment,
  type SaveHookDeploymentParams,
} from "../../actions/admin/hook-deployment"

export type SaveHookDeploymentData = Awaited<ReturnType<typeof saveHookDeployment>>
export type SaveHookDeploymentVariables = SaveHookDeploymentParams

export const saveHookDeploymentMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: SaveHookDeploymentVariables) => saveHookDeployment(client, variables),
    mutationKey: [...acsKeys.admin.all(), "saveHookDeployment"] as const,
    retry: false,
  }) satisfies UseMutationOptions<SaveHookDeploymentData, Error, SaveHookDeploymentVariables>
