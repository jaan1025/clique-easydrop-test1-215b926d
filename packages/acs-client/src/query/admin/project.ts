import type { UseMutationOptions } from "@tanstack/react-query"
import type { AcsClient } from "../../transport"
import { acsKeys } from "../keys"
import { getAppConf } from "../../actions/admin/app-conf"
import {
  saveProjectDeployment,
  type SaveProjectDeploymentParams,
  createProject,
  type CreateProjectParams,
  renameProject,
  type RenameProjectParams,
  updateProjectRpc,
  type UpdateProjectRpcParams,
  deleteProject,
  type DeleteProjectParams,
} from "../../actions/admin/project"

export type RenameProjectData = Awaited<ReturnType<typeof renameProject>>
export type RenameProjectVariables = Omit<RenameProjectParams, "migrationVersion">

export const renameProjectMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: async (variables: RenameProjectVariables) => {
      const app = await getAppConf(client, variables)
      return renameProject(client, { ...variables, migrationVersion: app.migrationVersion })
    },
    mutationKey: [...acsKeys.admin.all(), "renameProject"] as const,
    retry: false,
  }) satisfies UseMutationOptions<RenameProjectData, Error, RenameProjectVariables>

export type UpdateProjectRpcData = Awaited<ReturnType<typeof updateProjectRpc>>
export type UpdateProjectRpcVariables = Omit<UpdateProjectRpcParams, "migrationVersion">

export const updateProjectRpcMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: async (variables: UpdateProjectRpcVariables) => {
      const app = await getAppConf(client, variables)
      return updateProjectRpc(client, { ...variables, migrationVersion: app.migrationVersion })
    },
    mutationKey: [...acsKeys.admin.all(), "updateProjectRpc"] as const,
    retry: false,
  }) satisfies UseMutationOptions<UpdateProjectRpcData, Error, UpdateProjectRpcVariables>

export type DeleteProjectData = Awaited<ReturnType<typeof deleteProject>>
export type DeleteProjectVariables = Omit<DeleteProjectParams, "migrationVersion">

export const deleteProjectMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: async (variables: DeleteProjectVariables) => {
      const app = await getAppConf(client, variables)
      return deleteProject(client, { ...variables, migrationVersion: app.migrationVersion })
    },
    mutationKey: [...acsKeys.admin.all(), "deleteProject"] as const,
    retry: false,
  }) satisfies UseMutationOptions<DeleteProjectData, Error, DeleteProjectVariables>

export type CreateProjectData = Awaited<ReturnType<typeof createProject>>

export const createProjectMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: CreateProjectParams) => createProject(client, variables),
    mutationKey: [...acsKeys.admin.all(), "createProject"] as const,
    retry: false,
  }) satisfies UseMutationOptions<CreateProjectData, Error, CreateProjectParams>

export type SaveProjectDeploymentData = Awaited<ReturnType<typeof saveProjectDeployment>>

export const saveProjectDeploymentMutationOptions = (client: AcsClient) =>
  ({
    mutationFn: (variables: SaveProjectDeploymentParams) =>
      saveProjectDeployment(client, variables),
    mutationKey: [...acsKeys.admin.all(), "saveProjectDeployment"] as const,
    retry: false,
  }) satisfies UseMutationOptions<SaveProjectDeploymentData, Error, SaveProjectDeploymentParams>
