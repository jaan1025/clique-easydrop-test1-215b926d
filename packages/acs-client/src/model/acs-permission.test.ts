import { describe, expect, it } from "vitest"

import { ACS_PERMISSIONS, hasAcsPermission, type AcsPermission } from "./acs-permission"

const grants = [
  {
    app: "other",
    scope: "platform",
    permissions: ["org:create"],
  },
  {
    app: "acs",
    scope: "org-a",
    permissions: ["org:read", "stats:read"],
  },
  {
    app: "acs",
    scope: "platform",
    permissions: ["org:create"],
  },
] as const satisfies readonly {
  app: string
  scope: string
  permissions: readonly string[]
}[]

describe("hasAcsPermission", () => {
  it("matches app, scope, and permission on one grant", () => {
    expect(hasAcsPermission(grants, "org-a", "org:read")).toBe(true)
    expect(hasAcsPermission(grants, "platform", "org:create")).toBe(true)
  })

  it("does not match across grants or scopes", () => {
    expect(hasAcsPermission(grants, "org-a", "org:create")).toBe(false)
    expect(hasAcsPermission(grants, "org-b", "org:read")).toBe(false)
  })

  it("requires the app to be acs", () => {
    expect(
      hasAcsPermission(
        [
          {
            app: "other",
            scope: "org-a",
            permissions: ["org:read"],
          },
        ],
        "org-a",
        "org:read",
      ),
    ).toBe(false)
  })

  it("allows only creation and RPC permissions at platform scope", () => {
    const platform = [
      {
        app: "acs",
        scope: "platform",
        permissions: ["org:read", "org:write", "org:create", "rpc:read", "rpc:write"],
      },
    ] as const

    expect(hasAcsPermission(platform, "platform", "org:create")).toBe(true)
    expect(hasAcsPermission(platform, "platform", "rpc:read")).toBe(true)
    expect(hasAcsPermission(platform, "platform", "rpc:write")).toBe(true)
    expect(hasAcsPermission(platform, "platform", "org:read")).toBe(false)
    expect(hasAcsPermission(platform, "platform", "org:write")).toBe(false)
    expect(hasAcsPermission(platform, "platform", "project:write")).toBe(false)
    expect(
      hasAcsPermission(
        [{ app: "acs", scope: "org-a", permissions: ["org:create"] }],
        "org-a",
        "org:create",
      ),
    ).toBe(false)
  })

  it("exports every permission used by the ACS route catalog", () => {
    expect(ACS_PERMISSIONS).toEqual([
      "org:create",
      "org:read",
      "org:write",
      "project:write",
      "project:deploy",
      "hook:deploy",
      "configuration:write",
      "batch:upload",
      "batch:approve",
      "batch:reject",
      "batch:write",
      "recipient:write",
      "relayer:read",
      "relayer:write",
      "allocation:read",
      "allocation:write",
      "fees:write",
      "fees:withdraw",
      "rpc:read",
      "rpc:write",
      "stats:read",
      "history:read",
      "claim:trigger",
    ] satisfies readonly AcsPermission[])
  })
})
