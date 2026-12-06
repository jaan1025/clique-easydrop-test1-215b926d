import { createAcsClient, type AcsClient, type AdminClientConfig } from "./client"
import { createAcsError } from "./error"

export interface CreateAcsConfigOptions {
  baseUrl: string
  admin?: AdminClientConfig
  onUnauthorized?: () => void
  onPublicUnauthorized?: () => void
  isCurrent?: () => boolean
  defaultTimeoutMs?: number
}

export interface AcsConfig {
  readonly baseUrl: string
  readonly hasAdmin: boolean
  readonly getClient: {
    (kind: "admin"): AcsClient
    (kind: "public"): AcsClient
  }
}

export const createAcsConfig = (options: CreateAcsConfigOptions): AcsConfig => {
  const cache = new Map<"admin" | "public", AcsClient>()

  const buildClient = (kind: "admin" | "public"): AcsClient => {
    if (kind === "admin" && !options.admin?.credential) {
      throw createAcsError({
        status: 0,
        statusText: "Bad Request",
        body: undefined,
        url: options.baseUrl,
        message:
          "No admin client configured. Pass `admin: { credential }` to createAcsConfig before requesting an admin client.",
      })
    }

    const common = {
      baseUrl: options.baseUrl,
      defaultTimeoutMs: options.defaultTimeoutMs,
    }

    return kind === "admin"
      ? createAcsClient({
          ...common,
          kind,
          admin: options.admin!,
          onUnauthorized: options.onUnauthorized,
          isCurrent: options.isCurrent,
        })
      : createAcsClient({ ...common, kind, onUnauthorized: options.onPublicUnauthorized })
  }

  function getClient(kind: "admin"): AcsClient
  function getClient(kind: "public"): AcsClient
  function getClient(kind: "admin" | "public"): AcsClient {
    const cached = cache.get(kind)
    if (cached) return cached
    const client = buildClient(kind)
    cache.set(kind, client)
    return client
  }

  return {
    baseUrl: options.baseUrl,
    hasAdmin: Boolean(options.admin?.credential),
    getClient,
  }
}
