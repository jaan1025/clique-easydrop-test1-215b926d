import { describe, expect, it, vi } from "vitest"
import { MutationObserver, QueryClient } from "@tanstack/react-query"
import type { AcsClient } from "../../transport"
import {
  renameProjectMutationOptions,
  updateProjectRpcMutationOptions,
  deleteProjectMutationOptions,
} from "./project"
import { updateOrgTosMutationOptions } from "./org"
import {
  approveBatchesMutationOptions,
  rejectBatchesMutationOptions,
  configureBatchesMutationOptions,
} from "./batch"
import { saveHookDeploymentMutationOptions } from "./hook-deployment"

const fixture = () => {
  const request = vi.fn().mockResolvedValue({ migrationVersion: 17 })
  const client: AcsClient = {
    kind: "admin",
    request,
  }
  return { client, request }
}

const appId = "org-a"
const project = { deploymentId: "selected-project" }
const scopedProject = { appId, ...project }
const batches = [
  { deploymentId: "p-1", batchId: "batch-1" },
  { deploymentId: "p-2", batchId: "batch-2" },
]

const cases = [
  [
    "rename",
    "/admin/project/rename",
    (client: AcsClient) =>
      renameProjectMutationOptions(client).mutationFn({ ...scopedProject, displayName: "Renamed" }),
    { ...project, displayName: "Renamed" },
  ],
  [
    "RPC",
    "/admin/project/rpc",
    (client: AcsClient) =>
      updateProjectRpcMutationOptions(client).mutationFn({
        ...scopedProject,
        rpcUrl: "https://rpc.example",
      }),
    { ...project, rpcUrl: "https://rpc.example" },
  ],
  [
    "delete",
    "/admin/project/delete",
    (client: AcsClient) => deleteProjectMutationOptions(client).mutationFn(scopedProject),
    project,
  ],
  [
    "clear ToS",
    "/admin/org/tos",
    (client: AcsClient) => updateOrgTosMutationOptions(client).mutationFn({ appId, tosMessage: "" }),
    { tosMessage: "" },
  ],
  [
    "approve",
    "/admin/batch/approve",
    (client: AcsClient) =>
      approveBatchesMutationOptions(client).mutationFn({ appId, batches, migrationVersion: 10 }),
    { batches },
  ],
  [
    "reject",
    "/admin/batch/reject",
    (client: AcsClient) =>
      rejectBatchesMutationOptions(client).mutationFn({ appId, batches, migrationVersion: 10 }),
    { batches },
  ],
  [
    "configure",
    "/admin/batch/configuration",
    (client: AcsClient) =>
      configureBatchesMutationOptions(client).mutationFn({
        appId,
        migrationVersion: 10,
        changes: [{ ...project, batchId: "batch-1", configurationIds: ["abcdef12", "123456"] }],
      }),
    { changes: [{ ...project, batchId: "batch-1", configurationIds: ["abcdef12", "123456"] }] },
  ],
  [
    "revoke",
    "/admin/batch/configuration",
    (client: AcsClient) =>
      configureBatchesMutationOptions(client).mutationFn({
        appId,
        migrationVersion: 10,
        changes: [{ ...project, batchId: "batch-1", configurationIds: [] }],
      }),
    { changes: [{ ...project, batchId: "batch-1", configurationIds: [] }] },
  ],
] as const

describe("versioned console business writes", () => {
  it.each(cases.slice(0, 4))(
    "%s reads the current organization version and sends the business DTO",
    async (_name, route, run, fields) => {
      const { client, request } = fixture()
      request
        .mockResolvedValueOnce({ migrationVersion: 41 })
        .mockResolvedValueOnce({ migrationVersion: 42 })
      await expect(run(client)).resolves.toEqual({ migrationVersion: 42 })
      expect(request.mock.calls).toEqual([
        ["/admin/app_conf/org-a"],
        [route, { method: "POST", body: { ...fields, migrationVersion: 41, appId: "org-a" } }],
      ])
    },
  )

  it.each(cases.slice(0, 4))(
    "%s does not write if reading the version fails",
    async (_name, _route, run) => {
      const { client, request } = fixture()
      request.mockRejectedValueOnce(new Error("read failed"))
      await expect(run(client)).rejects.toThrow("read failed")
      expect(request).toHaveBeenCalledTimes(1)
    },
  )

  it("requires an organization before any request", async () => {
    const { client, request } = fixture()
    await expect(
      renameProjectMutationOptions(client).mutationFn({
        appId: "",
        ...project,
        displayName: "Name",
      }),
    ).rejects.toThrow("requires an appId")
    expect(request).not.toHaveBeenCalled()
  })

  it("keeps the mutation pending during the version read and propagates conflicts without retry", async () => {
    const { client, request } = fixture()
    let resolveRead!: (value: { migrationVersion: number }) => void
    const read = new Promise<{ migrationVersion: number }>((resolve) => {
      resolveRead = resolve
    })
    request.mockReturnValueOnce(read).mockRejectedValueOnce(new Error("Migration version mismatch"))
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: 2, retryDelay: 0 } },
    })
    const observer = new MutationObserver(queryClient, renameProjectMutationOptions(client))
    const pending = observer.mutate({ ...scopedProject, displayName: "Name" })
    const rejected = expect(pending).rejects.toThrow("Migration version mismatch")
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    expect(observer.getCurrentResult().isPending).toBe(true)
    resolveRead({ migrationVersion: 7 })
    await rejected
    expect(request).toHaveBeenCalledTimes(2)
    expect(observer.getCurrentResult().isError).toBe(true)
    queryClient.clear()
  })
})

describe("snapshot-versioned batch writes", () => {
  it.each(cases.slice(4))(
    "%s sends the reviewed version without refetching",
    async (_name, route, run, fields) => {
      const { client, request } = fixture()
      request.mockResolvedValue({ migrationVersion: 11 })
      await expect(run(client)).resolves.toEqual({ migrationVersion: 11 })
      expect(request.mock.calls).toEqual([
        [
          route,
          {
            method: "POST",
            body: { ...fields, appId: "org-a", migrationVersion: 10 },
          },
        ],
      ])
    },
  )

  it("does not fetch a new version or retry after a batch conflict", async () => {
    const { client, request } = fixture()
    request.mockRejectedValue(new Error("Migration version mismatch"))
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: 2, retryDelay: 0 } },
    })
    const observer = new MutationObserver(queryClient, approveBatchesMutationOptions(client))
    await expect(observer.mutate({ appId, batches, migrationVersion: 10 })).rejects.toThrow(
      "Migration version mismatch",
    )
    expect(request.mock.calls).toEqual([
      [
        "/admin/batch/approve",
        {
          method: "POST",
          body: { appId: "org-a", batches, migrationVersion: 10 },
        },
      ],
    ])
    queryClient.clear()
  })
})

describe("Hook deployment callback", () => {
  it.each(["transferHook", "lockHook", "linearPenaltyHook"] as const)(
    "saves %s without unrelated fields or a PATCH",
    async (hookType) => {
      const { client, request } = fixture()
      await saveHookDeploymentMutationOptions(client).mutationFn({
        appId,
        ...project,
        hookType,
        contractAddress: "0x1111111111111111111111111111111111111111",
      })
      expect(request.mock.calls).toEqual([
        [
          "/callback/hook/deploy",
          {
            method: "POST",
            body: {
              appId: "org-a",
              ...project,
              hookType,
              contractAddress: "0x1111111111111111111111111111111111111111",
            },
          },
        ],
      ])
    },
  )
})
