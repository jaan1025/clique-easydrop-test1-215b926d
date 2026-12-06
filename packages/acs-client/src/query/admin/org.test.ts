import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"

import type { AppConf } from "../../model"
import type { AcsClient } from "../../transport"
import { createOrgMutationOptions, listAppConfsQueryOptions } from "./org"

const appConf = (appId: string): AppConf => ({
  appId,
  deployments: {},
  gated: false,
  uniqueDevice: false,
  extra: { root: {}, displayName: appId },
  migrationVersion: 1,
})

const client = (appId = "org-a", cacheScope?: AcsClient["cacheScope"]): AcsClient => {
  const request = vi.fn().mockResolvedValue([appConf(appId)])
  return {
    kind: "admin",
    ...(cacheScope ? { cacheScope } : {}),
    request,
  }
}

const queryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: Infinity,
      },
    },
  })

describe("organization query options", () => {
  it("uses the list prefix without requiring an app scope", async () => {
    const acs = client()
    const options = listAppConfsQueryOptions(acs)

    expect(options.queryKey.slice(0, 4)).toEqual(["acs", "admin", "app-conf", "list"])
    const controller = new AbortController()
    await expect(options.queryFn({ signal: controller.signal })).resolves.toEqual([appConf("org-a")])
    expect(acs.request).toHaveBeenCalledExactlyOnceWith("/admin/app_conf", {
      signal: controller.signal,
    })
  })

  it("does not reuse a list cached for another client", async () => {
    const cache = queryClient()
    const first = client("org-a")
    const second = client("org-b")

    await cache.fetchQuery(listAppConfsQueryOptions(first))
    await expect(cache.fetchQuery(listAppConfsQueryOptions(second))).resolves.toEqual([
      appConf("org-b"),
    ])

    expect(first.request).toHaveBeenCalledOnce()
    expect(second.request).toHaveBeenCalledOnce()
  })

  it("partitions explicit cache scopes by base URL", async () => {
    const cache = queryClient()
    const first = client("org-a", ["https://acs-a.example", "shared-scope"])
    const second = client("org-b", ["https://acs-b.example", "shared-scope"])

    await cache.fetchQuery(listAppConfsQueryOptions(first))
    await expect(cache.fetchQuery(listAppConfsQueryOptions(second))).resolves.toEqual([
      appConf("org-b"),
    ])

    expect(first.request).toHaveBeenCalledOnce()
    expect(second.request).toHaveBeenCalledOnce()
  })

  it("shares the cache when clients intentionally declare the same scope", async () => {
    const cache = queryClient()
    const cacheScope = ["https://acs.example", "shared-session"] as const
    const first = client("org-a", cacheScope)
    const second = client("org-a", cacheScope)

    await cache.fetchQuery(listAppConfsQueryOptions(first))
    await expect(cache.fetchQuery(listAppConfsQueryOptions(second))).resolves.toEqual([
      appConf("org-a"),
    ])

    expect(first.request).toHaveBeenCalledOnce()
    expect(second.request).not.toHaveBeenCalled()
  })
})

describe("organization mutation options", () => {
  it("posts the create payload without retrying an ambiguous creation", async () => {
    const request = vi.fn().mockResolvedValue({ appId: "created-id", migrationVersion: 0 })
    const acs: AcsClient = {
      kind: "admin",
      request,
    }
    const options = createOrgMutationOptions(acs)

    await expect(
      options.mutationFn?.({ displayName: "Org", tosMessage: "Terms" }),
    ).resolves.toEqual({ appId: "created-id", migrationVersion: 0 })
    expect(options.retry).toBe(false)
    expect(request).toHaveBeenCalledExactlyOnceWith("/admin/org/create", {
      method: "POST",
      body: { displayName: "Org", tosMessage: "Terms" },
    })
  })
})
