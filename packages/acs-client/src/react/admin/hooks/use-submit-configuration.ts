"use client"
import { useMutation } from "@tanstack/react-query"
import {
  submitConfigurationMutationOptions,
  type SubmitConfigurationData,
} from "../../../query/admin/configuration"
import type { SubmitConfigurationParams } from "../../../actions/admin/configuration"
import type { MutationParameter } from "../../types/mutation-parameter"
import { useAdminClient } from "../../use-acs-config"

export type UseSubmitConfigurationParameters<TContext = unknown> = MutationParameter<
  SubmitConfigurationData,
  Error,
  SubmitConfigurationParams,
  TContext
>

export const useSubmitConfiguration = <TContext = unknown>(
  parameters: UseSubmitConfigurationParameters<TContext> = {},
) => {
  const client = useAdminClient()
  const { mutation } = parameters
  return useMutation({
    ...submitConfigurationMutationOptions(client),
    ...mutation,
    retry: false,
  })
}
