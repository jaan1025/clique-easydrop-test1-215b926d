import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  concatHex,
  encodeAbiParameters,
  encodeEventTopics,
  encodeFunctionData,
  encodePacked,
  size,
  parseAbi,
  parseAbiItem,
  zeroAddress,
  type Hash,
  type Hex,
  type PublicClient,
} from "viem"
import { computeMerkleRoot, deriveHandlerHash } from "@airdrop/airdrop-base/distributor"
import { getClaimConfiguration } from "./claim-configuration"
import abi from "../abi"

const distributor = `0x${"11".repeat(20)}` as const
const safe = `0x${"22".repeat(20)}` as const
const hash = `0x${"33".repeat(32)}` as Hash
const blockHash = `0x${"44".repeat(32)}` as Hash
const first = `0x${"55".repeat(32)}` as Hash
const selected = `0x${"66".repeat(32)}` as Hash
const handler = "social:42"
const root = computeMerkleRoot("evm", { handler, amount: 100n, proof: [] })
const params = { distributor, root, handler, recipient: safe, lastClaimedBlock: 42n }
const claimEvent = parseAbiItem(
  "event AirdropClaimed(address indexed account, bytes32 indexed root, uint256 amount)",
)
const extra = concatHex(["0x01", encodeAbiParameters([{ type: "bytes[]" }], [["0x"]])])
const claim = (data: Hex = extra) =>
  encodeFunctionData({
    abi,
    functionName: "claim",
    args: [[], "0x", 100n, 100n, deriveHandlerHash(handler), safe, data],
  })
const event = {
  address: distributor,
  logIndex: 5,
  transactionHash: hash,
  blockNumber: 42n,
  blockHash,
  topics: encodeEventTopics({
    abi: [claimEvent],
    eventName: "AirdropClaimed",
    args: { account: safe, root },
  }),
  data: encodeAbiParameters([{ type: "uint256" }], [100n]),
}
const getLogs = vi.fn()
const getTransaction = vi.fn()
const getTransactionReceipt = vi.fn()
const readContract = vi.fn()
const getBlock = vi.fn()
const request = vi.fn(() => {
  throw new Error("trace unavailable")
})
const client = {
  getLogs,
  getTransaction,
  getTransactionReceipt,
  readContract,
  getBlock,
  request,
} as unknown as PublicClient
let updates: unknown[]

beforeEach(() => {
  vi.resetAllMocks()
  updates = []
  getLogs.mockImplementation(({ event: definition }) =>
    definition.name === "AirdropClaimed" ? [event] : updates,
  )
  getTransaction.mockResolvedValue({ to: distributor, input: claim(), value: 0n })
  getTransactionReceipt.mockResolvedValue({
    status: "success",
    blockNumber: 42n,
    blockHash,
    logs: [event],
  })
  readContract.mockResolvedValue([first, selected])
  getBlock.mockResolvedValue({ hash: blockHash })
})

describe("v4 historical claim configuration", () => {
  it.each([
    ["direct", false],
    ["Safe", false],
    ["Safe", true],
    ["Safe MultiSend", false],
  ] as const)(
    "resolves index 1 through %s (indexed Safe hash: %s) without traces or a claim-log scan",
    async (envelope, indexed) => {
      if (envelope !== "direct") {
        const multiSend = `0x${"88".repeat(20)}` as const
        const payload =
          envelope === "Safe MultiSend"
            ? encodeFunctionData({
                abi: parseAbi(["function multiSend(bytes transactions)"]),
                functionName: "multiSend",
                args: [
                  encodePacked(
                    ["uint8", "address", "uint256", "uint256", "bytes"],
                    [0, distributor, 0n, BigInt(size(claim())), claim()],
                  ),
                ],
              })
            : claim()
        const safeAbi = parseAbi([
          "function execTransaction(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,bytes signatures) returns (bool)",
        ])
        getTransaction.mockResolvedValue({
          to: safe,
          value: 0n,
          input: encodeFunctionData({
            abi: safeAbi,
            functionName: "execTransaction",
            args: [
              envelope === "Safe MultiSend" ? multiSend : distributor,
              0n,
              payload,
              envelope === "Safe MultiSend" ? 1 : 0,
              0n,
              0n,
              0n,
              zeroAddress,
              zeroAddress,
              "0x",
            ],
          }),
        })
        const topics = encodeEventTopics({
          abi: [parseAbiItem("event ExecutionSuccess(bytes32 txHash, uint256 payment)")],
          eventName: "ExecutionSuccess",
        })
        getTransactionReceipt.mockResolvedValue({
          status: "success",
          blockNumber: 42n,
          blockHash,
          logs: [
            event,
            {
              address: safe,
              logIndex: 6,
              topics: indexed ? [...topics, hash] : topics,
              data: indexed
                ? encodeAbiParameters([{ type: "uint256" }], [0n])
                : encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }], [hash, 0n]),
            },
          ],
        })
      }
      expect(await getClaimConfiguration(client, params)).toMatchObject({
        configurationId: selected,
        recipient: safe,
      })
      expect(readContract).toHaveBeenCalledWith(
        expect.objectContaining({ functionName: "getConfigurationIds", blockNumber: 41n }),
      )
      expect(readContract).not.toHaveBeenCalledWith(
        expect.objectContaining({ functionName: "version" }),
      )
      for (const [call] of getLogs.mock.calls)
        expect(call).toMatchObject({ fromBlock: 42n, toBlock: 42n })
      expect(request).not.toHaveBeenCalled()
    },
  )

  it("rejects a successful outer receipt with no successful Safe execution", async () => {
    const safeAbi = parseAbi([
      "function execTransaction(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,bytes signatures) returns (bool)",
    ])
    getTransaction.mockResolvedValue({
      to: safe,
      value: 0n,
      input: encodeFunctionData({
        abi: safeAbi,
        functionName: "execTransaction",
        args: [distributor, 0n, claim(), 0, 0n, 0n, 0n, zeroAddress, zeroAddress, "0x"],
      }),
    })
    await expect(getClaimConfiguration(client, params)).rejects.toThrow("Safe claim execution")
  })

  it.each(["ExecutionFromModuleSuccess", "ExecutionFromModuleFailure"] as const)(
    "checks the Safe module outcome from %s",
    async (eventName) => {
      const safeAbi = parseAbi([
        "function execTransactionFromModule(address to,uint256 value,bytes data,uint8 operation) returns (bool)",
        "event ExecutionFromModuleSuccess(address indexed module)",
        "event ExecutionFromModuleFailure(address indexed module)",
      ])
      getTransaction.mockResolvedValue({
        to: safe,
        value: 0n,
        input: encodeFunctionData({
          abi: safeAbi,
          functionName: "execTransactionFromModule",
          args: [distributor, 0n, claim(), 0],
        }),
      })
      getTransactionReceipt.mockResolvedValue({
        status: "success",
        blockNumber: 42n,
        blockHash,
        logs: [
          event,
          {
            address: safe,
            logIndex: 6,
            topics: encodeEventTopics({ abi: safeAbi, eventName, args: { module: distributor } }),
            data: "0x",
          },
        ],
      })
      const result = getClaimConfiguration(client, params)
      if (eventName === "ExecutionFromModuleSuccess") {
        await expect(result).resolves.toMatchObject({ configurationId: selected })
      } else {
        await expect(result).rejects.toThrow("Safe claim execution")
      }
    },
  )

  it("uses a same-block earlier configuration update, preserving set deduplication", async () => {
    updates = [
      {
        logIndex: 2,
        transactionHash: `0x${"77".repeat(32)}`,
        blockHash,
        args: { configurationIds: [first, first, selected] },
      },
    ]
    expect(await getClaimConfiguration(client, params)).toMatchObject({ configurationId: selected })
    expect(
      readContract.mock.calls.some(([call]) => call.functionName === "getConfigurationIds"),
    ).toBe(false)
  })

  it("does not use a configuration update occurring later in the same block", async () => {
    updates = [
      {
        logIndex: 9,
        transactionHash: `0x${"77".repeat(32)}`,
        blockHash,
        args: { configurationIds: [] },
      },
    ]
    expect(await getClaimConfiguration(client, params)).toMatchObject({ configurationId: selected })
  })

  it("rejects configuration changes inside the claim transaction", async () => {
    updates = [
      {
        logIndex: 3,
        transactionHash: hash,
        blockHash,
        args: { configurationIds: [first, selected] },
      },
    ]
    await expect(getClaimConfiguration(client, params)).rejects.toThrow(
      "inside the claim transaction",
    )
  })

  it("does not confuse another handler's claim to the same recipient with this allocation", async () => {
    await expect(
      getClaimConfiguration(client, { ...params, handler: "someone-else" }),
    ).rejects.toThrow("could not be identified")
  })

  it("rejects opaque wrappers instead of inferring ownership from the receipt", async () => {
    getTransaction.mockResolvedValue({ to: safe, input: "0x12345678", value: 0n })
    await expect(getClaimConfiguration(client, params)).rejects.toThrow("match the encoded claims")
  })

  it("rejects mismatched execution events", async () => {
    getTransactionReceipt.mockResolvedValue({
      status: "success",
      blockNumber: 42n,
      blockHash,
      logs: [{ ...event, data: encodeAbiParameters([{ type: "uint256" }], [101n]) }],
    })
    await expect(getClaimConfiguration(client, params)).rejects.toThrow("execution events")
  })

  it("propagates unavailable historical state rather than selecting today's first config", async () => {
    readContract.mockRejectedValue(new Error("historical state unavailable"))
    await expect(getClaimConfiguration(client, params)).rejects.toThrow(
      "historical state unavailable",
    )
  })

  it("rejects a reorg during lookup", async () => {
    getBlock.mockResolvedValue({ hash: first })
    await expect(getClaimConfiguration(client, params)).rejects.toThrow("chain changed")
  })
})

it("matches a dynamic address handler by its UTF-8 hash, independently of the recipient", async () => {
  const identity = "0x52908400098527886E0F7030069857D2E4169EE7"
  const dynamicRoot = computeMerkleRoot("evm", { handler: identity, dynamicRecipient: true, amount: 100n, proof: [] })
  const dynamicEvent = {
    ...event,
    args: { account: safe, root: dynamicRoot, amount: 100n },
    topics: encodeEventTopics({ abi: [claimEvent], eventName: "AirdropClaimed", args: { account: safe, root: dynamicRoot } }),
  }
  getLogs.mockImplementation(({ event: definition }) => definition.name === "AirdropClaimed" ? [dynamicEvent] : [])
  getTransaction.mockResolvedValue({ to: distributor, input: encodeFunctionData({
    abi, functionName: "claim",
    args: [[], "0x", 100n, 100n, deriveHandlerHash(identity, true), safe, extra],
  }) })
  getTransactionReceipt.mockResolvedValue({ status: "success", blockNumber: 42n, blockHash, logs: [dynamicEvent] })
  const input = { ...params, handler: identity, root: dynamicRoot, dynamicRecipient: true }
  expect(await getClaimConfiguration(client, input)).toMatchObject({ recipient: safe, configurationId: selected })
  await expect(getClaimConfiguration(client, { ...input, handler: safe })).rejects.toThrow("could not be identified")
  await expect(getClaimConfiguration(client, { ...input, handler: identity.toLowerCase() })).rejects.toThrow("could not be identified")
})

it("resolves a MetaMask delegation-wrapped claim against its execution event", async () => {
  const delegationAbi = parseAbi(["function redeemDelegations(bytes[] permissionContexts,bytes32[] modes,bytes[] executionCallDatas)"])
  const manager = "0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3"
  getTransaction.mockResolvedValue({
    to: manager, value: 0n,
    input: encodeFunctionData({
      abi: delegationAbi, functionName: "redeemDelegations",
      args: [["0x"], [`0x${"00".repeat(32)}`], [encodePacked(["address", "uint256", "bytes"], [distributor, 0n, claim()])]],
    }),
  })
  expect(await getClaimConfiguration(client, params)).toMatchObject({
    configurationId: selected, recipient: safe, consumedDelta: 100n,
  })
  expect(request).not.toHaveBeenCalled()
})
