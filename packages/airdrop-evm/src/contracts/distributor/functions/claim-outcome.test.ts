import { beforeEach, describe, expect, it, vi } from "vitest"
import { encodeAbiParameters, type PublicClient } from "viem"
import { getClaimOutcome } from "./claim-outcome"

const mocks = vi.hoisted(() => ({ claim: vi.fn() }))
vi.mock("./claim-configuration", () => ({ getClaimConfiguration: mocks.claim }))

const distributor = `0x${"11".repeat(20)}` as const
const recipient = `0x${"22".repeat(20)}` as const
const lock = `0x${"33".repeat(20)}` as const
const linearPenalty = `0x${"44".repeat(20)}` as const
const transfer = `0x${"55".repeat(20)}` as const
const root = `0x${"66".repeat(32)}` as const
const selected = `0x${"77".repeat(32)}` as const
const blockHash = `0x${"88".repeat(32)}` as const
const params = {
  distributor, recipient, root, handler: recipient, lastClaimedBlock: 42n,
  consumed: 100n, hookContracts: { lock, linearPenalty },
}
const claim = {
  configurationId: selected,
  consumedDelta: 100n,
  hookData: [encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], [100n, 60n]), "0x"],
  receipt: { transactionIndex: 3, blockHash },
}
const readContract = vi.fn()
const getLogs = vi.fn()
const getBlock = vi.fn()
const client = { readContract, getLogs, getBlock } as unknown as PublicClient

beforeEach(() => {
  vi.resetAllMocks()
  mocks.claim.mockResolvedValue(claim)
  getLogs.mockResolvedValue([])
  // Block time differs from the signed penalty timestamp in the call data.
  getBlock.mockResolvedValue({ hash: blockHash, timestamp: 65n })
  readContract.mockImplementation(async ({ functionName, args, blockNumber }) => {
    expect(args).toEqual([selected])
    expect(blockNumber).toBe(42n)
    if (functionName === "penaltyConfigs") return [0n, 100n]
    if (functionName === "getBatchConfiguration") return {
      strategies: [
        { hook: linearPenalty, proportion: 10n ** 18n },
        { hook: transfer, proportion: 0n },
      ],
      fallbackHook: 1n,
    }
    throw new Error(`Unexpected current-configuration read: ${functionName}`)
  })
})

describe("historical claim outcome", () => {
  it("attributes the selected configuration at the claim block using its signed penalty time", async () => {
    expect(await getClaimOutcome(client, params)).toEqual({
      consumed: 100n, claimed: 60n, forfeited: 40n, locked: 0n,
    })
    expect(readContract).not.toHaveBeenCalledWith(expect.objectContaining({ functionName: "configurationIdAt" }))
    for (const [query] of getLogs.mock.calls) expect(query).toMatchObject({ fromBlock: 42n, toBlock: 42n })
  })

  it("keeps a historical lock outcome when the current configuration has changed", async () => {
    mocks.claim.mockResolvedValue({ ...claim, hookData: ["0x"] })
    readContract.mockImplementation(async ({ blockNumber }) => ({
      strategies: [{ hook: blockNumber === 42n ? lock : transfer, proportion: 10n ** 18n }],
      fallbackHook: 0n,
    }))
    expect(await getClaimOutcome(client, params)).toEqual({
      consumed: 100n, claimed: 0n, forfeited: 0n, locked: 100n,
    })
  })

  it("does not apply the latest configuration to earlier partial claims", async () => {
    mocks.claim.mockResolvedValue({ ...claim, consumedDelta: 25n })
    expect(await getClaimOutcome(client, params)).toBeNull()
    expect(readContract).not.toHaveBeenCalled()
  })

  it.each([3, 4])("rejects a strategy update at transaction index %s", async (transactionIndex) => {
    getLogs.mockResolvedValueOnce([{ transactionIndex }])
    await expect(getClaimOutcome(client, params)).rejects.toThrow("same block")
  })

  it("allows a configuration set earlier in the same block", async () => {
    getLogs.mockResolvedValue([{ transactionIndex: 2 }])
    expect(await getClaimOutcome(client, params)).toMatchObject({ claimed: 60n, forfeited: 40n })
  })

  it("rejects a penalty parameter update after the claim", async () => {
    getLogs.mockResolvedValueOnce([]).mockResolvedValueOnce([{ transactionIndex: 4 }])
    await expect(getClaimOutcome(client, params)).rejects.toThrow("same block")
  })

  it("propagates unavailable historical RPC state instead of using current configuration", async () => {
    readContract.mockRejectedValue(new Error("Historical state unavailable"))
    await expect(getClaimOutcome(client, params)).rejects.toThrow("Historical state unavailable")
  })

  it("rejects a block change during historical reads", async () => {
    getBlock.mockResolvedValue({ hash: root })
    await expect(getClaimOutcome(client, params)).rejects.toThrow("chain changed")
  })
})
