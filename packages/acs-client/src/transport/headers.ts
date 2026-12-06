export type AcsClientKind = "admin" | "public"

export const ACS_HEADER = {
  apiKey: "x-api-key",
  requestId: "x-request-id",
} as const

export const buildAdminHeaders = (credential: string): Record<string, string> => ({
  [ACS_HEADER.apiKey]: credential,
})
