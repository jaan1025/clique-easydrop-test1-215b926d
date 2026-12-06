import { describe, expect, it, vi } from "vitest"
import { QueryClient, QueryObserver } from "@tanstack/react-query"
import { evmKeys } from "@airdrop/chain-evm-kit/query"
import { getAddress, type Address, type Hash } from "viem"
import { evmHookStreamQueryOptions } from "./hook-stream"

const address = "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd" as Address
const params = {
  chainId: 1,
  distributor: address,
  lockHook: address,
  root: `0x${"11".repeat(32)}` as Hash,
  recipient: address,
  handler: address,
  lastClaimedBlock: 42n,
}

describe("current hook stream keys", () => {
  it("separates allocation handlers and later claims from the same recipient", () => {
    const key = evmHookStreamQueryOptions(undefined, params).queryKey
    expect(evmHookStreamQueryOptions(undefined, { ...params, handler: "social:42" }).queryKey).not.toEqual(key)
    expect(evmHookStreamQueryOptions(undefined, { ...params, lastClaimedBlock: 43n }).queryKey).not.toEqual(key)
  })

  it("separates recipient mappings and does not cache a mutable route forever", () => {
    const first = evmHookStreamQueryOptions(undefined, params)
    const second = evmHookStreamQueryOptions(undefined, { ...params, recipient: `0x${"22".repeat(20)}` })
    expect(first.queryKey).not.toEqual(second.queryKey)
    expect(first.staleTime).toBe(0)
  })

  it("shares a cache for differently cased representations of the same EVM address", () => {
    expect(
      evmHookStreamQueryOptions(undefined, { ...params, recipient: address }).queryKey,
    ).toEqual(
      evmHookStreamQueryOptions(undefined, { ...params, recipient: getAddress(address) }).queryKey,
    )
  })

  it("retries a failed hook mapping query when the EVM cache is invalidated", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
    const queryFn = vi.fn(async () => ({ status: "unavailable" as const })).mockRejectedValueOnce(new Error("Temporary RPC failure"))
    const observer = new QueryObserver(client, {
      ...evmHookStreamQueryOptions(undefined, { ...params, recipient: address }),
      queryFn,
      retry: false,
    })
    const unsubscribe = observer.subscribe(() => {})

    try {
      await observer.refetch()
      expect(observer.getCurrentResult().isError).toBe(true)

      // AllocationDetailPage's Retry button invalidates this shared prefix.
      await client.invalidateQueries({ queryKey: evmKeys.all() })

      expect(queryFn).toHaveBeenCalledTimes(2)
      expect(observer.getCurrentResult().isSuccess).toBe(true)
    } finally {
      unsubscribe()
      client.clear()
    }
  })
})
