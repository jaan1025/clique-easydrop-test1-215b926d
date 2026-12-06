export const ACS_PERMISSIONS = [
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
] as const

export type AcsPermission = (typeof ACS_PERMISSIONS)[number]

const PLATFORM_PERMISSIONS = new Set<AcsPermission>(["org:create", "rpc:read", "rpc:write"])

export const hasAcsPermission = (
  grants: readonly {
    app: string
    scope: string
    permissions: readonly string[]
  }[],
  scope: string,
  permission: AcsPermission,
): boolean => {
  if (!scope || (scope === "platform") !== PLATFORM_PERMISSIONS.has(permission)) {
    return false
  }

  return grants.some(
    (grant) =>
      grant.app === "acs" && grant.scope === scope && grant.permissions.includes(permission),
  )
}
