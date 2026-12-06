import { beforeEach, describe, expect, it, vi } from "vitest"

const captured: {
  onRequest?: unknown
  onResponseError?: unknown
  defaults: {
    adapter?: unknown
    env?: { fetch?: unknown }
  }
} = { defaults: {} }
const fakeRequest = vi.fn()

vi.mock("@airdrop/shared/client", () => ({
  createClient: (options: Record<string, unknown>) => {
    captured.onRequest = options.onRequest
    captured.onResponseError = options.onResponseError
    captured.defaults = {}
    return { request: fakeRequest, defaults: captured.defaults }
  },
}))

import { createAcsClient } from "./client"
import { isAcsError } from "./error"

const headers = () => {
  const values = new Map<string, string>()
  return {
    set: (key: string, value: string) => values.set(key, value),
    get: (key: string) => values.get(key),
  }
}

const reject = (error: unknown) =>
  (captured.onResponseError as (value: unknown) => Promise<never>)(error)

beforeEach(() => {
  fakeRequest.mockReset()
  captured.defaults = {}
})

describe("createAcsClient request policy", () => {
  it("fails fast for a missing or empty admin credential", () => {
    expect(() => createAcsClient({ kind: "admin", baseUrl: "https://acs.example" } as never)).toThrow()
    expect(() =>
      createAcsClient({
        kind: "admin",
        baseUrl: "https://acs.example",
        admin: { credential: "" },
      }),
    ).toThrow()
  })

  it("sends the raw credential as x-api-key", () => {
    createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: " raw-secret " },
    })
    const requestHeaders = headers()
    ;(captured.onRequest as (config: { headers: typeof requestHeaders }) => unknown)({
      headers: requestHeaders,
    })
    expect(requestHeaders.get("x-api-key")).toBe(" raw-secret ")
  })

  it("does not add admin credentials to public requests", () => {
    createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    const requestHeaders = headers()
    ;(captured.onRequest as (config: { headers: typeof requestHeaders }) => unknown)({
      headers: requestHeaders,
    })
    expect(requestHeaders.get("x-api-key")).toBeUndefined()
  })

  it("leaves public transport selection unchanged", () => {
    createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    expect(captured.defaults.adapter).toBeUndefined()
    expect(captured.defaults.env).toBeUndefined()
  })

  it("uses one stable redirect-rejecting fetch wrapper for admin clients", () => {
    createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "first" },
    })
    const firstFetch = captured.defaults.env?.fetch

    createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "second" },
    })

    expect(captured.defaults.adapter).toBe("fetch")
    expect(captured.defaults.env?.fetch).toBe(firstFetch)
  })

  it("exposes the declared admin cache scope without the credential", () => {
    const client = createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "secret", cacheScope: "session-123" },
    })
    expect(client.cacheScope).toEqual(["https://acs.example", "session-123"])
    expect(JSON.stringify(client.cacheScope)).not.toContain("secret")
  })

  it("omits cache scope when admin config does not declare one", () => {
    const client = createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "secret" },
    })
    expect(client).not.toHaveProperty("cacheScope")
  })
})

describe("ACS response normalization", () => {
  it("uses the actual admin 401 body and calls the callback", async () => {
    const onUnauthorized = vi.fn()
    createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "secret" },
      onUnauthorized,
    })

    await expect(
      reject({
        config: { url: "/admin/app_conf" },
        response: {
          status: 401,
          statusText: "Unauthorized",
          data: { error: "credential rejected", code: 40101 },
        },
      }),
    ).rejects.toMatchObject({
      kind: "AcsError",
      status: 401,
      body: { error: "credential rejected", code: 40101 },
      code: 40101,
      message: "credential rejected",
    })
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it("reports a public 401 to the client callback and preserves its body", async () => {
    const onUnauthorized = vi.fn()
    createAcsClient({
      kind: "public",
      baseUrl: "https://acs.example",
      onUnauthorized,
    })

    await expect(
      reject({
        config: { url: "/public" },
        response: {
          status: 401,
          statusText: "Unauthorized",
          data: { error: "public rejected", code: 40101 },
        },
      }),
    ).rejects.toMatchObject({
      status: 401,
      body: { error: "public rejected", code: 40101 },
      message: "public rejected",
    })
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it("maps geo, vpn, and 429 statuses", async () => {
    createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    await expect(
      reject({
        response: { status: 403, statusText: "Forbidden", data: {}, headers: { reason: "geo" } },
      }),
    ).rejects.toMatchObject({ message: "Access from your current location is not permitted." })
    await expect(
      reject({
        response: { status: 403, statusText: "Forbidden", data: {}, headers: { reason: "vpn" } },
      }),
    ).rejects.toMatchObject({ message: "Please disable your VPN to proceed." })
    await expect(
      reject({ response: { status: 429, statusText: "Too Many", data: {} } }),
    ).rejects.toMatchObject({ message: "Too many requests. Please try again later." })
  })

  it("maps both timeout codes and preserves cancellation", async () => {
    createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    for (const code of ["ETIMEDOUT", "ECONNABORTED"]) {
      await expect(reject({ code })).rejects.toMatchObject({
        kind: "AcsError",
        status: 0,
        statusText: "Timeout",
      })
    }
    const cancellation = Object.assign(new Error("cancelled"), { code: "ERR_CANCELED" })
    await expect(reject(cancellation)).rejects.toBe(cancellation)
  })

  it("normalizes network failures", async () => {
    createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    const error = await reject({ message: "socket hang up" }).catch((value) => value)
    expect(isAcsError(error)).toBe(true)
    expect(error.status).toBe(0)
  })
})

describe("admin response freshness", () => {
  const admin = (isCurrent: () => boolean) =>
    createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "secret" },
      isCurrent,
    })

  it("checks current at send", async () => {
    const client = admin(() => false)
    fakeRequest.mockResolvedValue({ data: {} })
    await expect(client.request("/admin")).rejects.toMatchObject({ name: "AbortError" })
    expect(fakeRequest).not.toHaveBeenCalled()
  })

  it("checks current before resolving", async () => {
    let current = true
    const client = admin(() => current)
    fakeRequest.mockImplementation(async () => {
      current = false
      return { data: { stale: true } }
    })
    await expect(client.request("/admin")).rejects.toMatchObject({ name: "AbortError" })
  })

  it("does not inspect a late stale 401 or invoke its callback", async () => {
    let current = true
    const onUnauthorized = vi.fn()
    const client = createAcsClient({
      kind: "admin",
      baseUrl: "https://acs.example",
      admin: { credential: "secret" },
      isCurrent: () => current,
      onUnauthorized,
    })
    fakeRequest.mockImplementation(async () => {
      current = false
      return reject({
        response: {
          status: 401,
          statusText: "Unauthorized",
          data: {
            get error(): string {
              throw new Error("stale body was read")
            },
          },
        },
      })
    })
    await expect(client.request("/admin")).rejects.toMatchObject({ name: "AbortError" })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})

describe("request shaping", () => {
  it("builds query params and leaves GET bodies absent", async () => {
    const client = createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    fakeRequest.mockResolvedValue({ data: { ok: true } })
    await client.request("/path", { query: { a: 1, b: ["x", "y"], c: undefined } })
    expect(fakeRequest.mock.calls[0][0]).toMatchObject({
      method: "GET",
      params: { a: "1", b: "x,y" },
      data: undefined,
    })
  })

  it("sets JSON content type but leaves FormData content type unset", async () => {
    const client = createAcsClient({ kind: "public", baseUrl: "https://acs.example" })
    fakeRequest.mockResolvedValue({ data: {} })
    await client.request("/json", { method: "POST", body: { value: 1 } })
    expect(fakeRequest.mock.calls[0][0].headers["Content-Type"]).toBe("application/json")
    await client.request("/form", { method: "POST", body: new FormData() })
    expect(fakeRequest.mock.calls[1][0].headers["Content-Type"]).toBeUndefined()
  })
})
