import { describe, expect, it } from "vitest"
import {
  encodeAbiParameters,
  encodeFunctionData,
  encodePacked,
  getAddress,
  parseAbi,
  zeroHash,
  type Hex,
} from "viem"
import { decodeTransactionCall } from "./decode-call"
import type { TransactionCall } from "./call-types"

const manager = "0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3"
const target = getAddress("0x2f0f27a1390f13d816511061cc9039b5f7e276f4")
const singleMode = zeroHash
const batchMode = `0x01${"00".repeat(31)}` as const
const redemptionAbi = parseAbi([
  "function redeemDelegations(bytes[] permissionContexts,bytes32[] modes,bytes[] executionCallDatas)",
])
const executionAbi = parseAbi([
  "function execute((address target,uint256 value,bytes callData)[] executions)",
])[0].inputs
const inner: TransactionCall = { to: target, value: 7n, data: "0x12345678", operation: "call" }
const pack = (call: TransactionCall) =>
  encodePacked(["address", "uint256", "bytes"], [call.to, call.value, call.data])
const redeem = (
  modes: Hex[],
  data: Hex[],
  contexts: Hex[] = modes.map(() => "0x"),
): TransactionCall => ({
  to: manager,
  value: 0n,
  operation: "call",
  data: encodeFunctionData({
    abi: redemptionAbi,
    functionName: "redeemDelegations",
    args: [contexts, modes, data],
  }),
})

describe("ERC-7710 delegation calldata", () => {
  it("decodes the single-default layout used by the AXIS Base Sepolia claim", () => {
    // 0x3dca855d…82f8a used this selector and mode with a packed target/value/calldata.
    const outer = redeem([singleMode], [pack(inner)])
    expect(outer.data.slice(0, 10)).toBe("0xcef6d209")
    expect(decodeTransactionCall(outer)).toMatchObject({
      status: "decoded",
      decoder: "delegation",
      functionName: "redeemDelegations",
      children: [{ status: "opaque", call: inner }],
    })
  })
  it("preserves redemption and batch execution order", () => {
    const second = { ...inner, value: 12n, data: "0xaabb" as const }
    const batch = encodeAbiParameters(executionAbi, [
      [
        { target, value: inner.value, callData: inner.data },
        { target, value: second.value, callData: second.data },
      ],
    ])
    expect(
      decodeTransactionCall(redeem([singleMode, batchMode], [pack(second), batch])),
    ).toMatchObject({
      status: "decoded",
      children: [{ call: second }, { call: inner }, { call: second }],
    })
  })
  it("expands nested delegation wrappers using the existing recursion", () => {
    const nested = redeem([singleMode], [pack(inner)])
    expect(decodeTransactionCall(redeem([singleMode], [pack(nested)]))).toMatchObject({
      status: "decoded",
      children: [{ status: "decoded", children: [{ call: inner }] }],
    })
  })
  it.each([
    `0x0001${"00".repeat(30)}`, // try execution does not prove every child succeeded
    `0x0101${"00".repeat(30)}`,
    `0xff${"00".repeat(31)}`, // delegatecall has different execution semantics
    `0x${"00".repeat(31)}01`, // custom mode payload
  ] as Hex[])("rejects unsupported execution mode %s", (mode) => {
    expect(decodeTransactionCall(redeem([mode], [pack(inner)]))).toMatchObject({
      status: "invalid",
      decoder: "delegation",
    })
  })
  it("rejects mismatched arrays and truncated execution data without a partial result", () => {
    for (const outer of [
      redeem([singleMode], []),
      redeem([singleMode], [pack(inner)], []),
      redeem([singleMode, singleMode], [pack(inner), "0x12"]),
      redeem([batchMode], ["0x12"]),
    ]) {
      expect(decodeTransactionCall(outer)).toMatchObject({
        status: "invalid",
        decoder: "delegation",
      })
      expect(decodeTransactionCall(outer)).not.toHaveProperty("children")
    }
  })
  it("handles empty batches and single calls with empty calldata", () => {
    expect(decodeTransactionCall(redeem([], []))).toMatchObject({ status: "decoded", children: [] })
    expect(
      decodeTransactionCall(redeem([singleMode], [pack({ ...inner, data: "0x" })])),
    ).toMatchObject({
      status: "decoded",
      children: [{ call: { ...inner, data: "0x" } }],
    })
  })
  it.each(["0xcef6d209", "0xcef6d2090", "0xcef6d209zz"] as Hex[])(
    "rejects malformed recognized data %s",
    (data) => {
      expect(decodeTransactionCall({ ...inner, data })).toMatchObject({
        status: "invalid",
        decoder: "delegation",
      })
    },
  )
})
