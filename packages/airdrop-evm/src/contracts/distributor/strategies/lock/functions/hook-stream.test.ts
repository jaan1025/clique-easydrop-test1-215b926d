import { beforeEach, describe, expect, it, vi } from "vitest"
import { encodeEventTopics, encodeAbiParameters, parseAbiItem, zeroAddress, type PublicClient } from "viem"
import { getHookStream } from "./hook-stream"
const history = vi.hoisted(() => vi.fn())
vi.mock("../../../functions/claim-configuration", () => ({ getClaimConfiguration: history }))

const params = {
  handler: "social:alice",
  lastClaimedBlock: 42n,
  distributor: "0x1111111111111111111111111111111111111111" as const,
  lockHook: "0x2222222222222222222222222222222222222222" as const,
  root: `0x${"33".repeat(32)}` as const,
  recipient: "0x4444444444444444444444444444444444444444" as const,
}
const lock = "0x5555555555555555555555555555555555555555" as const
const configurationId = `0x${"66".repeat(32)}` as const
const readContract = vi.fn()
const unsupported = vi.fn().mockRejectedValue(new Error("RPC method not supported"))
const client = {
  readContract, request: unsupported, getLogs: unsupported,
  getTransaction: unsupported, getTransactionReceipt: unsupported,
} as unknown as PublicClient
let currentLock: string
let streamId: bigint
let recipient: string
let amount: bigint
let configurationIds: readonly string[]
beforeEach(() => {
  vi.clearAllMocks()
  const creationAbi = [parseAbiItem("event StreamCreated(address indexed creator, address indexed beneficiary, uint256 indexed amount, uint256 streamId)")]
  history.mockResolvedValue({
    configurationId, recipient: params.recipient, logIndex: 5, previousClaimLogIndex: -1,
    receipt: { logs: [{
      address: lock, logIndex: 3,
      topics: encodeEventTopics({ abi: creationAbi, eventName: "StreamCreated", args: { creator: params.lockHook, beneficiary: params.recipient, amount: 100n } }),
      data: encodeAbiParameters([{ type: "uint256" }], [0n]),
    }] },
  })
  currentLock = lock
  streamId = 0n
  recipient = params.recipient
  amount = 100n
  configurationIds = [configurationId]
  readContract.mockImplementation(async ({ functionName }) => {
    if (functionName === "getConfigurationIds") return configurationIds
    if (functionName === "streamPresets") return [1n, 0n, 100n, 0n, 0n, 1n, currentLock, false]
    if (functionName === "streamIds") return streamId
    if (functionName === "streams") return [recipient, params.distributor, lock, amount, 0n, 1n, 1n, 100n, 0n, 0n, 1n]
    throw new Error(`Unexpected read: ${functionName}`)
  })
})

describe("current LockHook stream mapping", () => {
  it("resolves stream zero with the verified claim configuration without trace", async () => {
    expect(await getHookStream(client, params)).toEqual({ status: "resolved", stream: { ...params, lock, streamId: 0n, configurationId } })
    expect(unsupported).not.toHaveBeenCalled()
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({
      address: params.lockHook, functionName: "streamIds",
      args: [params.distributor, params.root, params.recipient],
    }))
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({
      address: params.distributor, functionName: "getConfigurationIds", args: [params.root],
    }))
  })
  it("rejects a replaced lock and overwritten ID that no longer match the creation event", async () => {
    currentLock = params.distributor
    streamId = 7n
    await expect(getHookStream(client, params)).rejects.toThrow("matched uniquely")
    expect(unsupported).not.toHaveBeenCalled()
  })
  it("returns no current route when batch revocation cleared the configuration list", async () => {
    configurationIds = []
    expect(await getHookStream(client, params)).toEqual({ status: "unavailable" })
    expect(history).not.toHaveBeenCalled()
    expect(readContract).toHaveBeenCalledTimes(1)
    expect(unsupported).not.toHaveBeenCalled()
  })
  it("preserves RPC failures instead of treating them as an empty configuration list", async () => {
    const error = new Error("RPC unavailable")
    readContract.mockRejectedValueOnce(error)
    await expect(getHookStream(client, params)).rejects.toBe(error)
  })
  it("recognizes a transfer-only choice among configurations that also offer locking", async () => {
    history.mockResolvedValue({ configurationId, recipient: params.recipient, logIndex: 5, previousClaimLogIndex: -1, receipt: { logs: [] } })
    configurationIds = [`0x${"77".repeat(32)}`, configurationId]
    expect(await getHookStream(client, params)).toEqual({ status: "not-created" })
    expect(readContract).toHaveBeenCalledTimes(1)
  })
  it("returns no route for an undeployed lock", async () => {
    currentLock = zeroAddress
    expect(await getHookStream(client, params)).toEqual({ status: "unavailable" })
    expect(readContract.mock.calls.some(([call]) => call.functionName === "streams")).toBe(false)
  })
  it("does not misclassify a replaced LockHook as a transfer-only claim", async () => {
    expect(await getHookStream(client, { ...params, lockHook: lock })).toEqual({ status: "unavailable" })
    expect(readContract).toHaveBeenCalledTimes(1)
  })
  it("rejects a live stream for another recipient, including an unset mapping's default ID zero", async () => {
    recipient = params.distributor
    await expect(getHookStream(client, params)).rejects.toThrow("recipient")
  })
  it("keeps the mapping after full claim or revoke deletes the stream record", async () => {
    recipient = zeroAddress
    amount = 0n
    expect(await getHookStream(client, params)).toEqual({ status: "resolved", stream: { ...params, lock, streamId: 0n, configurationId } })
  })
  it("uses the selected configuration even when it is not the current first entry", async () => {
    configurationIds = [`0x${"77".repeat(32)}`, configurationId]
    const stream = await getHookStream(client, params)
    expect(stream.stream?.configurationId).toBe(configurationId)
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({
      functionName: "streamPresets", args: [params.distributor, configurationId],
    }))
  })
  it("does not restore a removed claim configuration", async () => {
    configurationIds = [`0x${"77".repeat(32)}`]
    expect(await getHookStream(client, params)).toEqual({ status: "unavailable" })
    expect(readContract).toHaveBeenCalledTimes(1)
  })

})
