import type { UseMutationOptions } from "@tanstack/react-query"
import type { AcsClient } from "../../transport"
import {
  submitConfiguration,
  saveConfiguration,
  type SubmitConfigurationParams,
  type SaveConfigurationParams,
} from "../../actions/admin/configuration"
import { acsKeys } from "../keys"

export type SubmitConfigurationData = Awaited<ReturnType<typeof submitConfiguration>>
export type SaveConfigurationData = Awaited<ReturnType<typeof saveConfiguration>>

export const submitConfigurationMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: SubmitConfigurationParams) => submitConfiguration(client, variables),
    mutationKey: [...acsKeys.admin.all(), "submitConfiguration"] as const,
    retry: false,
  }) satisfies UseMutationOptions<SubmitConfigurationData, Error, SubmitConfigurationParams>

export const saveConfigurationMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: SaveConfigurationParams) => saveConfiguration(client, variables),
    mutationKey: [...acsKeys.admin.all(), "saveConfiguration"] as const,
    retry: false,
  }) satisfies UseMutationOptions<SaveConfigurationData, Error, SaveConfigurationParams>
