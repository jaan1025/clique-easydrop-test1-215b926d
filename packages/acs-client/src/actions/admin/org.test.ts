import { describe, expect, it, vi } from "vitest"

import type { AcsClient } from "../../transport"
import { createOrg, listAppConfs } from "./org"

const fixture = () => {
  const request = vi.fn()
  const client: AcsClient = {
    kind: "admin",
    request,
  }
  return { client, request }
}

describe("listAppConfs", () => {
  it("gets the full organization list from the unscoped admin endpoint", async () => {
    const { client, request } = fixture()
    const appConfs = [
      {
        appId: "org-a",
        deployments: {},
        gated: false,
        uniqueDevice: false,
        extra: { root: {}, displayName: "Organization A" },
        migrationVersion: 1,
      },
      {
        appId: "org-b",
        deployments: {},
        gated: false,
        uniqueDevice: true,
        extra: { root: {}, displayName: "Organization B" },
        migrationVersion: 2,
      },
    ]
    request.mockResolvedValue(appConfs)

    await expect(listAppConfs(client)).resolves.toEqual(appConfs)
    expect(request).toHaveBeenCalledExactlyOnceWith("/admin/app_conf")
  })

  it("preserves the valid empty-list result", async () => {
    const { client, request } = fixture()
    request.mockResolvedValue([])

    await expect(listAppConfs(client)).resolves.toEqual([])
    expect(request).toHaveBeenCalledExactlyOnceWith("/admin/app_conf")
  })

  it("forwards TanStack Query cancellation to the request", async () => {
    const { client, request } = fixture()
    const controller = new AbortController()
    request.mockResolvedValue([])

    await listAppConfs(client, controller.signal)

    expect(request).toHaveBeenCalledExactlyOnceWith("/admin/app_conf", {
      signal: controller.signal,
    })
  })
})

describe("createOrg", () => {
  it("posts only the display name and ToS and returns the server identity", async () => {
    const { client, request } = fixture()
    request.mockResolvedValue({ appId: "created-id", migrationVersion: 0 })

    await expect(
      createOrg(client, { displayName: "New org", tosMessage: "Terms" }),
    ).resolves.toEqual({ appId: "created-id", migrationVersion: 0 })
    expect(request).toHaveBeenCalledExactlyOnceWith("/admin/org/create", {
      method: "POST",
      body: { displayName: "New org", tosMessage: "Terms" },
    })
  })

  it("preserves an empty ToS string", async () => {
    const { client, request } = fixture()
    request.mockResolvedValue({ appId: "created-id", migrationVersion: 0 })

    await createOrg(client, { displayName: "New org", tosMessage: "" })
    expect(request).toHaveBeenCalledExactlyOnceWith("/admin/org/create", {
      method: "POST",
      body: { displayName: "New org", tosMessage: "" },
    })
  })
})
