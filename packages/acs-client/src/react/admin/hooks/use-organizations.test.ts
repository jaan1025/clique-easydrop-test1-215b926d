import { beforeEach, describe, expect, it, vi } from "vitest"

const hooks = vi.hoisted(() => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
  useAcsConfig: vi.fn(),
}))

vi.mock("@tanstack/react-query", () => ({
  skipToken: Symbol("skipToken"),
  useQuery: hooks.useQuery,
  useMutation: hooks.useMutation,
  useQueryClient: hooks.useQueryClient,
}))

vi.mock("../../use-acs-config", () => ({
  useAcsConfig: hooks.useAcsConfig,
}))

import type { AcsClient } from "../../../transport"
import { useCreateOrg, useListAppConfs } from "./use-organizations"

type CacheScope = readonly [baseUrl: string, scope: string]
type CacheScopedClient = AcsClient & { readonly cacheScope?: CacheScope }

const client = (cacheScope?: CacheScope): CacheScopedClient => ({
  kind: "admin",
  ...(cacheScope ? { cacheScope } : {}),
  request: vi.fn(),
})

const expectedListKey = (acs: CacheScopedClient) => {
  const options = useListAppConfsOptions(acs)
  return options.queryKey
}

const useListAppConfsOptions = (acs: CacheScopedClient) => {
  hooks.useAcsConfig.mockReturnValue({ hasAdmin: true, getClient: () => acs })
  hooks.useQuery.mockReturnValue({ status: "pending" })
  useListAppConfs()
  return hooks.useQuery.mock.calls.at(-1)?.[0]
}

describe("useListAppConfs", () => {
  beforeEach(() => {
    hooks.useQuery.mockReset()
    hooks.useMutation.mockReset()
    hooks.useQueryClient.mockReset()
    hooks.useAcsConfig.mockReset()
  })

  it("uses a signed-out key and skips all requests until an admin client exists", () => {
    hooks.useAcsConfig.mockReturnValue({
      hasAdmin: false,
      getClient: vi.fn(),
    })
    hooks.useQuery.mockReturnValue({ status: "idle" })

    expect(
      useListAppConfs({
        query: { enabled: true, staleTime: 42 },
      }),
    ).toEqual({ status: "idle" })
    expect(hooks.useQuery).toHaveBeenCalledOnce()
    expect(hooks.useQuery.mock.calls[0]?.[0]).toMatchObject({
      queryKey: ["acs", "admin", "app-conf", "list", "signed-out"],
      enabled: false,
      staleTime: 42,
    })
    expect(hooks.useQuery.mock.calls[0]?.[0].queryFn).toEqual(expect.any(Symbol))
  })

  it("uses the available admin client", () => {
    const acs = client()
    hooks.useAcsConfig.mockReturnValue({
      hasAdmin: true,
      getClient: () => acs,
    })
    hooks.useQuery.mockReturnValue({ status: "pending" })

    useListAppConfs()

    const options = hooks.useQuery.mock.calls[0]?.[0]
    expect(options.enabled).toBe(true)
    expect(options.queryFn).toEqual(expect.any(Function))
  })

  it("preserves a caller enabled function when an admin client exists", () => {
    const enabled = vi.fn(() => true)
    hooks.useAcsConfig.mockReturnValue({
      hasAdmin: true,
      getClient: () => client(),
    })
    hooks.useQuery.mockReturnValue({ status: "pending" })

    useListAppConfs({ query: { enabled } })

    expect(hooks.useQuery.mock.calls[0]?.[0].enabled).toBe(enabled)
  })
})

describe("useCreateOrg", () => {
  beforeEach(() => {
    hooks.useQuery.mockReset()
    hooks.useMutation.mockReset()
    hooks.useQueryClient.mockReset()
    hooks.useAcsConfig.mockReset()
  })

  it("invalidates only the initiating client's exact list key", async () => {
    const acs = client(["https://acs.example", "current-session"])
    const events: string[] = []
    const invalidateQueries = vi.fn(async () => {
      events.push("invalidate")
    })
    const onSuccess = vi.fn(() => {
      events.push("onSuccess")
    })
    hooks.useAcsConfig.mockReturnValue({
      hasAdmin: true,
      getClient: () => acs,
    })
    hooks.useQueryClient.mockReturnValue({ invalidateQueries })
    hooks.useMutation.mockReturnValue({ mutateAsync: vi.fn() })

    useCreateOrg({ mutation: { onSuccess } })

    const key = expectedListKey(acs)
    expect(key).toEqual(["acs", "admin", "app-conf", "list", "https://acs.example", "current-session"])

    const options = hooks.useMutation.mock.calls[0]?.[0]
    await options.onSuccess(
      { appId: "new-org", migrationVersion: 0 },
      { displayName: "Org", tosMessage: "Terms" },
      undefined,
      undefined,
    )

    expect(invalidateQueries).toHaveBeenCalledExactlyOnceWith({
      queryKey: key,
      exact: true,
    })
    expect(onSuccess).toHaveBeenCalledOnce()
    expect(events).toEqual(["invalidate", "onSuccess"])
  })

  it("rejects mutation work when no admin client exists", () => {
    hooks.useAcsConfig.mockReturnValue({
      hasAdmin: false,
      getClient: vi.fn(),
    })
    hooks.useQueryClient.mockReturnValue({
      invalidateQueries: vi.fn(),
    })
    hooks.useMutation.mockReturnValue({ mutateAsync: vi.fn() })

    useCreateOrg()

    const options = hooks.useMutation.mock.calls[0]?.[0]
    expect(() =>
      options.mutationFn({
        displayName: "Org",
        tosMessage: "Terms",
      }),
    ).toThrow("requires an admin client")
  })
})
