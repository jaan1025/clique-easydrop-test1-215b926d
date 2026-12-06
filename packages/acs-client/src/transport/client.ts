import {
  createClient,
  type RequestInterceptor,
  type ResponseErrorInterceptor,
} from "@airdrop/shared/client"
import { createAcsError, extractCode, extractMessage } from "./error"
import { buildAdminHeaders, type AcsClientKind } from "./headers"

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  query?: Record<
    string,
    string | number | boolean | null | undefined | readonly (string | number)[]
  >
  headers?: Record<string, string>
  signal?: AbortSignal
  timeoutMs?: number
}

export interface AdminClientConfig {
  credential: string
  cacheScope?: string
}

interface CommonClientOptions {
  baseUrl: string
  defaultTimeoutMs?: number
  onUnauthorized?: () => void
  isCurrent?: () => boolean
}

interface PublicClientOptions extends CommonClientOptions {
  kind: "public"
}

interface AdminClientOptions extends CommonClientOptions {
  kind: "admin"
  admin: AdminClientConfig
}

export type CreateAcsClientOptions = AdminClientOptions | PublicClientOptions

export interface AcsClient {
  readonly kind: AcsClientKind
  readonly cacheScope?: readonly [baseUrl: string, scope: string]
  request: <T = unknown>(path: string, options?: RequestOptions) => Promise<T>
}

interface WireError {
  message?: string
  code?: string
  config?: { url?: string }
  response?: {
    status: number
    statusText: string
    data: unknown
    headers?: Record<string, unknown>
  }
}

const ADMIN_PATH_ERROR = 'Admin ACS requests require an origin-relative path starting with "/".'

const adminFetch = ((input: URL | Request | string, init?: RequestInit) =>
  globalThis.fetch(input, {
    ...init,
    redirect: "error",
  })) as typeof globalThis.fetch

const abortStaleAdminRequest = (): never => {
  throw new DOMException("The ACS session changed.", "AbortError")
}

const assertAdminPath = (path: string): void => {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(path)
  ) {
    throw createAcsError({
      status: 0,
      statusText: "Bad Request",
      body: undefined,
      url: path,
      message: ADMIN_PATH_ERROR,
    })
  }
}

const isFormData = (value: unknown): value is FormData =>
  typeof FormData !== "undefined" && value instanceof FormData

const buildParams = (query: RequestOptions["query"]): Record<string, string> | undefined => {
  if (!query) return undefined
  const params: Record<string, string> = {}
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) {
      if (value.length > 0) params[key] = value.join(",")
    } else {
      params[key] = String(value)
    }
  }
  return params
}

const readHeaderReason = (headers: Record<string, unknown> | undefined): unknown =>
  headers?.reason ?? headers?.Reason

const normalizeWireError = (wire: WireError) => {
  const url = wire.config?.url ?? ""

  if (wire.code === "ERR_CANCELED") {
    return undefined
  }

  if (wire.response) {
    const { status, statusText, data, headers } = wire.response
    const reason = readHeaderReason(headers)
    const message =
      status === 403 && reason === "geo"
        ? "Access from your current location is not permitted."
        : status === 403 && reason === "vpn"
          ? "Please disable your VPN to proceed."
          : status === 429
            ? "Too many requests. Please try again later."
            : extractMessage(data, `${status} ${statusText}`)

    return createAcsError({
      status,
      statusText,
      body: data,
      url,
      message,
      code: extractCode(data),
    })
  }

  if (wire.code === "ETIMEDOUT" || wire.code === "ECONNABORTED") {
    return createAcsError({
      status: 0,
      statusText: "Timeout",
      body: undefined,
      url,
      message: "Request timed out. Please try again.",
    })
  }

  return createAcsError({
    status: 0,
    statusText: "Network Error",
    body: undefined,
    url,
    message: wire.message
      ? `Network error: ${wire.message}`
      : "Connection failed. Check your internet and try again.",
  })
}

export const createAcsClient = (options: CreateAcsClientOptions): AcsClient => {
  const admin = options.kind === "admin" ? options.admin : undefined
  if (options.kind === "admin" && !admin?.credential) {
    throw createAcsError({
      status: 0,
      statusText: "Bad Request",
      body: undefined,
      url: options.baseUrl,
      message: 'createAcsClient({ kind: "admin" }) requires a non-empty admin credential.',
    })
  }
  const isCurrent = () => !admin || options.isCurrent?.() !== false
  const assertCurrent = () => {
    if (!isCurrent()) abortStaleAdminRequest()
  }

  const onRequest: RequestInterceptor = (config) => {
    assertCurrent()
    if (!admin) return config
    for (const [key, value] of Object.entries(buildAdminHeaders(admin.credential))) {
      config.headers.set(key, value)
    }
    return config
  }

  const onResponseError: ResponseErrorInterceptor = (error) => {
    const wire = error as WireError
    if (wire.code === "ERR_CANCELED") return Promise.reject(error)
    assertCurrent()
    const normalized = normalizeWireError(wire)
    if (normalized?.status === 401) options.onUnauthorized?.()
    return Promise.reject(normalized ?? error)
  }

  const instance = createClient({
    baseURL: options.baseUrl,
    timeoutMs: options.defaultTimeoutMs ?? 30000,
    onRequest,
    onResponseError,
  })

  if (admin) {
    instance.defaults.adapter = "fetch"
    instance.defaults.env = { fetch: adminFetch }
  }

  const scope = admin?.cacheScope
  const cacheScope =
    scope !== undefined ? ([options.baseUrl, scope] as const) : undefined

  return {
    kind: options.kind,
    ...(cacheScope ? { cacheScope } : {}),
    request: async <T = unknown>(path: string, requestOptions: RequestOptions = {}): Promise<T> => {
      if (admin) assertAdminPath(path)
      assertCurrent()

      const { method = "GET", body, query, headers, signal, timeoutMs } = requestOptions
      const requestHeaders: Record<string, string> = { ...headers }
      if (body !== undefined && !isFormData(body)) {
        requestHeaders["Content-Type"] = requestHeaders["Content-Type"] ?? "application/json"
      }

      try {
        const response = await instance.request<T>({
          url: path,
          method,
          params: buildParams(query),
          headers: requestHeaders,
          data: body,
          signal,
          ...(timeoutMs !== undefined ? { timeout: timeoutMs } : {}),
        })
        assertCurrent()
        return response.data
      } catch (error) {
        assertCurrent()
        throw error
      }
    },
  }
}
