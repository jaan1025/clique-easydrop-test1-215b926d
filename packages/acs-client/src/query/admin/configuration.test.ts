import { describe, expect, it, vi } from "vitest"
import { MutationObserver, QueryClient } from "@tanstack/react-query"
import type { AcsClient } from "../../transport"
import {
  submitConfigurationMutationOptions,
  saveConfigurationMutationOptions,
} from "./configuration"
import { uploadBatchMutationOptions } from "./upload"

const fixture = () => {
  const request = vi
    .fn()
    .mockResolvedValue({ configurationId: "abc123", configurationHash: "0x1", transactions: [] })
  const client: AcsClient = { kind: "admin", request }
  return { client, request }
}

describe("configuration requests", () => {
  it("submits flat raw fields with explicit identity and the caller's version", async () => {
    const { client, request } = fixture()
    const body = {
      appId: "org",
      deploymentId: "project",
      configurationId: "abc123",
      migrationVersion: 7,
      displayName: "Transfer",
      strategy: [{ hook: "transferHook" as const, proportion: "1000000000000000000" }],
      fallbackIdx: "0",
    }
    await submitConfigurationMutationOptions(client).mutationFn(body)
    expect(request.mock.calls).toEqual([
      ["/admin/configuration/create", { method: "POST", body }],
    ])
  })
  it("passes all returned transaction hashes through, not just the first txHash", async () => {
    const { client, request } = fixture()
    const result = {
      configurationId: "abc123",
      configurationHash: "0x1",
      txHash: "tx1",
      transactions: [
        { operation: "setHooks", txHash: "tx1" },
        { operation: "setLockPreset", txHash: "tx2" },
      ],
    }
    request.mockResolvedValue(result)
    expect(
      await submitConfigurationMutationOptions(client).mutationFn({
        appId: "org",
        deploymentId: "p",
        configurationId: "abc123",
        displayName: "Name",
        strategy: [{ hook: "transferHook", proportion: "0" }],
        fallbackIdx: "0",
      }),
    ).toBe(result)
  })
  it("saves metadata-only edits without raw fields or fabricated transaction history", async () => {
    const { client, request } = fixture()
    const before = {
      displayName: "Before",
      strategy: [{ hook: "transferHook" as const, proportion: "100" }],
      fallbackIdx: "0",
    }
    await saveConfigurationMutationOptions(client).mutationFn({
      appId: "org",
      deploymentId: "p",
      configurationId: "abc123",
      migrationVersion: 8,
      before,
      displayName: "After",
      description: "",
    })
    expect(request.mock.calls).toEqual([
      [
        "/callback/configuration/create",
        {
          method: "POST",
          body: {
            appId: "org",
            deploymentId: "p",
            configurationId: "abc123",
            migrationVersion: 8,
            before,
            displayName: "After",
            description: "",
          },
        },
      ],
    ])
  })
  it("never automatically resubmits an uncertain transaction request", async () => {
    const { client, request } = fixture()
    request.mockRejectedValue(new Error("timeout"))
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: 2, retryDelay: 0 } },
    })
    const observer = new MutationObserver(queryClient, submitConfigurationMutationOptions(client))
    await expect(
      observer.mutate({
        appId: "org",
        deploymentId: "p",
        configurationId: "abc123",
        displayName: "Name",
        strategy: [{ hook: "transferHook", proportion: "0" }],
        fallbackIdx: "0",
      }),
    ).rejects.toThrow("timeout")
    expect(request).toHaveBeenCalledOnce()
    queryClient.clear()
  })
})

describe("atomic batch upload", () => {
  it("sends only business multipart fields, with the file last", async () => {
    const { client, request } = fixture()
    const file = new File(["address,allocation\n0xabc,123\n"], "allocations.csv", {
      type: "text/csv",
    })
    await uploadBatchMutationOptions(client).mutationFn({
      appId: "org",
      deploymentId: "project",
      batchId: "STRabc123",
      file,
      fileHash: "hash",
      configuration: "abc123:def12345",
      requestId: "request",
      createAt: "2026-10-29T00:00:00.000Z",
    })
    expect(request).toHaveBeenCalledOnce()
    expect(request.mock.calls[0]![0]).toBe("/admin/batch/upload")
    const options = request.mock.calls[0]![1]
    expect(options.method).toBe("POST")
    const body = options.body as FormData
    const fields = [...body.keys()]
    expect(fields.pop()).toBe("file")
    expect(fields.sort()).toEqual([
      "appId",
      "batchId",
      "configuration",
      "createAt",
      "deploymentId",
      "fileHash",
      "requestId",
    ])
    expect(body.get("appId")).toBe("org")
    expect(body.get("deploymentId")).toBe("project")
    expect(body.get("configuration")).toBe("abc123:def12345")
    expect(await (body.get("file") as File).text()).toBe(await file.text())
  })
})
