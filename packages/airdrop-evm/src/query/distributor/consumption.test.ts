import { describe, expect, it, vi } from "vitest"
import { QueryClient } from "@tanstack/react-query"
import { type PublicClient } from "viem"
import { deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
import { evmConsumptionQueryOptions } from "./consumption"
it("isolates A→B and B own allocations, including differently cased handlers", async () => {
  const a = "0x52908400098527886E0F7030069857D2E4169EE7"
  const b = "0x1111111111111111111111111111111111111111"
  const values = new Map(
    [a, a.toLowerCase(), b].map((handler, index) => [
      deriveHandlerHash(handler, true),
      BigInt(index + 1),
    ]),
  )
  const readContract = vi.fn(async ({ args }) => [42n, values.get(args[1]) ?? 0n])
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  const base = {
    appId: "app",
    deployment: "project",
    chainId: 8453,
    batch: "batch",
    distributor: b,
    merkleRoot: `0x${"11".repeat(32)}` as const,
    publicClient: {
      readContract,
      getBlock: vi.fn().mockResolvedValue({ timestamp: 1n }),
    } as unknown as PublicClient,
  }
  for (const [index, handler] of [a, a.toLowerCase(), b].entries()) {
    const options = evmConsumptionQueryOptions({ ...base, handler, dynamicRecipient: true })
    expect((await client.fetchQuery(options))?.consumed).toBe(BigInt(index + 1))
    expect(options.queryKey).not.toEqual(
      evmConsumptionQueryOptions({ ...base, handler, dynamicRecipient: false }).queryKey,
    )
  }
})
