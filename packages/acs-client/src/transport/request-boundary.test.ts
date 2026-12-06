import { afterEach, describe, expect, it, vi } from "vitest"

import { createAcsClient, type CreateAcsClientOptions } from "./client"
import { isAcsError } from "./error"

const originalFetch = globalThis.fetch

const adminOptions = (
  options: Partial<Omit<Extract<CreateAcsClientOptions, { kind: "admin" }>, "kind" | "admin">> = {},
) =>
  ({
    kind: "admin",
    baseUrl: "https://acs.example/api",
    admin: { credential: "raw-credential" },
    ...options,
  }) as const

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe("admin request boundary", () => {
  it.each([
    "https://other.example/admin/app_conf",
    "http://acs.example/admin/app_conf",
    "//other.example/admin/app_conf",
    "/\\other.example/admin/app_conf",
    "\\\\other.example/admin/app_conf",
    "\\/other.example/admin/app_conf",
    "/\tother.example/admin/app_conf",
    "/\nother.example/admin/app_conf",
    "https://acs.example/api/admin/app_conf",
  ])("rejects %j before fetch", async (path) => {
    const fetch = vi.fn()
    globalThis.fetch = fetch

    const error = await createAcsClient(adminOptions())
      .request(path)
      .catch((value) => value)

    expect(isAcsError(error)).toBe(true)
    expect(error).toMatchObject({
      status: 0,
      statusText: "Bad Request",
      url: path,
      message: 'Admin ACS requests require an origin-relative path starting with "/".',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it("sends the raw credential to the configured origin with redirects rejected", async () => {
    const fetch = vi.fn(
      async (input: URL | Request | string, init?: RequestInit): Promise<Response> => {
        expect(input).toBeInstanceOf(Request)
        expect((input as Request).url).toBe("https://acs.example/api/admin/app_conf")
        expect((input as Request).headers.get("x-api-key")).toBe("raw-credential")
        expect(init?.redirect).toBe("error")
        return new Response("[]", {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      },
    )
    globalThis.fetch = fetch

    await expect(createAcsClient(adminOptions()).request("/admin/app_conf")).resolves.toEqual([])
    expect(fetch).toHaveBeenCalledOnce()
  })

  it("normalizes a real fetch timeout", async () => {
    globalThis.fetch = vi.fn((input: URL | Request | string) => {
      const signal = input instanceof Request ? input.signal : undefined
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true })
      })
    })

    await expect(
      createAcsClient(adminOptions({ defaultTimeoutMs: 5 })).request("/admin"),
    ).rejects.toMatchObject({
      kind: "AcsError",
      status: 0,
      statusText: "Timeout",
    })
  })

  it("calls the admin callback for a current 401", async () => {
    const onUnauthorized = vi.fn()
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "credential rejected", code: 40101 }), {
          status: 401,
          statusText: "Unauthorized",
          headers: { "content-type": "application/json" },
        }),
    )

    await expect(
      createAcsClient(adminOptions({ onUnauthorized })).request("/admin"),
    ).rejects.toMatchObject({
      kind: "AcsError",
      status: 401,
      code: 40101,
      message: "credential rejected",
    })
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it("drops a late stale 401 without invoking its callback", async () => {
    let current = true
    const onUnauthorized = vi.fn()
    globalThis.fetch = vi.fn(async () => {
      current = false
      return new Response(JSON.stringify({ error: "expired", code: 40101 }), {
        status: 401,
        statusText: "Unauthorized",
        headers: { "content-type": "application/json" },
      })
    })

    await expect(
      createAcsClient(adminOptions({ isCurrent: () => current, onUnauthorized })).request(
        "/admin",
      ),
    ).rejects.toMatchObject({ name: "AbortError" })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})
