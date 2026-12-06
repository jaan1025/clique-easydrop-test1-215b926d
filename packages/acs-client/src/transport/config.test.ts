import { describe, expect, it, vi } from "vitest"

const createAcsClient = vi.hoisted(() =>
  vi.fn((_options: Record<string, unknown> = {}) => ({ request: vi.fn() })),
)

vi.mock("./client", () => ({ createAcsClient }))

import { createAcsConfig } from "./config"
import type { AdminClientConfig } from "./index"

describe("createAcsConfig", () => {
  it("gives admin and public clients their own 401 handling", () => {
    createAcsClient.mockClear()
    const admin: AdminClientConfig = { credential: "secret", cacheScope: "session-123" }
    const isCurrent = vi.fn(() => true)
    const onUnauthorized = vi.fn()
    const onPublicUnauthorized = vi.fn()
    const config = createAcsConfig({
      baseUrl: "https://acs.example",
      admin,
      isCurrent,
      onUnauthorized,
      onPublicUnauthorized,
    })

    config.getClient("admin")
    config.getClient("public")

    const [adminOptions, publicOptions] = createAcsClient.mock.calls.map(([options]) => options)
    expect(adminOptions).toMatchObject({
      kind: "admin",
      admin,
      isCurrent,
      onUnauthorized,
    })
    expect(publicOptions).toMatchObject({
      kind: "public",
      onUnauthorized: onPublicUnauthorized,
    })
    expect(publicOptions).not.toHaveProperty("admin")
    expect(publicOptions).not.toHaveProperty("isCurrent")
  })

  it("allows a config without admin", () => {
    createAcsClient.mockClear()
    const config = createAcsConfig({
      baseUrl: "https://acs.example",
      onUnauthorized: vi.fn(),
    })

    config.getClient("public")

    expect(config.hasAdmin).toBe(false)
    expect(createAcsClient).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: "public", onUnauthorized: undefined }),
    )
    expect(() => config.getClient("admin")).toThrow()
  })

  it("treats an empty credential as no usable admin client", () => {
    createAcsClient.mockClear()
    const config = createAcsConfig({
      baseUrl: "https://acs.example",
      admin: { credential: "" },
    })

    expect(config.hasAdmin).toBe(false)
    expect(() => config.getClient("admin")).toThrow()
    expect(createAcsClient).not.toHaveBeenCalled()
  })
})
