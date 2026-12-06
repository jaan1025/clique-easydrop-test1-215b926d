import { describe, expect, it, vi } from "vitest"
import {
  concat,
  encodeFunctionData,
  encodePacked,
  erc20Abi,
  parseAbi,
  size,
  zeroAddress,
  type Hex,
} from "viem"
import { decodeTransactionCall } from "./decode-call"
import { safeTransactionCallDecoder } from "./safe-call-decoder"
import type { DecodedTransactionCall, TransactionCall, TransactionCallDecoder } from "./call-types"

const SAFE = "0x1111111111111111111111111111111111111111"
const TOKEN = "0x2222222222222222222222222222222222222222"
const RECIPIENT = "0x3333333333333333333333333333333333333333"
const MULTISEND = "0x4444444444444444444444444444444444444444"
const safeAbi = parseAbi([
  "function execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes) returns (bool)",
  "function execTransactionFromModule(address,uint256,bytes,uint8) returns (bool)",
  "function execTransactionFromModuleReturnData(address,uint256,bytes,uint8) returns (bool,bytes)",
  "function multiSend(bytes)",
])

const transfer: TransactionCall = {
  to: TOKEN,
  value: 0n,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [RECIPIENT, 123n] }),
  operation: "call",
}

const safeCall = (
  inner: TransactionCall,
  operation = inner.operation === "call" ? 0 : 1,
): TransactionCall => ({
  to: SAFE,
  value: 99n,
  operation: "call",
  data: encodeFunctionData({
    abi: safeAbi,
    functionName: "execTransaction",
    args: [
      inner.to,
      inner.value,
      inner.data,
      operation,
      200_000n,
      0n,
      1n,
      zeroAddress,
      zeroAddress,
      "0x1234",
    ],
  }),
})

const multiSend = (packed: Hex): TransactionCall => ({
  to: MULTISEND,
  value: 0n,
  operation: "delegatecall",
  data: encodeFunctionData({ abi: safeAbi, functionName: "multiSend", args: [packed] }),
})

const packCall = (call: TransactionCall): Hex =>
  encodePacked(
    ["uint8", "address", "uint256", "uint256", "bytes"],
    [call.operation === "call" ? 0 : 1, call.to, call.value, BigInt(size(call.data)), call.data],
  )

const childrenOf = (node: DecodedTransactionCall) => {
  expect(node.status).toBe("decoded")
  if (node.status !== "decoded") throw new Error("Expected decoded envelope")
  return node.children
}

describe("decodeTransactionCall", () => {
  it("keeps a direct business call opaque with its original bytes", () => {
    expect(decodeTransactionCall(transfer)).toEqual({ call: transfer, status: "opaque" })
  })

  it("unwraps a Safe execution without confusing outer ETH value with inner value", () => {
    const inner = { ...transfer, value: 5n }
    const outer = safeCall(inner)
    expect(outer.data.slice(0, 10)).toBe("0x6a761202")
    expect(decodeTransactionCall(outer)).toEqual({
      call: outer,
      status: "decoded",
      decoder: "safe",
      functionName: "execTransaction",
      children: [{ call: inner, status: "opaque" }],
    })
  })

  it("preserves delegatecall rather than claiming an ordinary call/value transfer", () => {
    const inner: TransactionCall = { ...transfer, value: 9n, operation: "delegatecall" }
    expect(childrenOf(decodeTransactionCall(safeCall(inner)))[0]).toEqual({
      call: inner,
      status: "opaque",
    })
  })

  it.each(["execTransactionFromModule", "execTransactionFromModuleReturnData"] as const)(
    "unwraps %s when that calldata is available",
    (functionName) => {
      const outer: TransactionCall = {
        to: SAFE,
        value: 0n,
        operation: "call",
        data: encodeFunctionData({
          abi: safeAbi,
          functionName,
          args: [transfer.to, 0n, transfer.data, 0],
        }),
      }
      expect(decodeTransactionCall(outer)).toMatchObject({
        status: "decoded",
        functionName,
        children: [{ call: transfer, status: "opaque" }],
      })
    },
  )

  it("preserves the Safe → MultiSend → nested Safe hierarchy and batch order", () => {
    const payment: TransactionCall = { to: RECIPIENT, value: 7n, data: "0x", operation: "call" }
    const nested = safeCall(transfer)
    const batch = multiSend(concat([packCall(payment), packCall(nested), packCall(transfer)]))
    const root = decodeTransactionCall(safeCall(batch))
    const [decodedBatch] = childrenOf(root)
    expect(decodedBatch.call).toEqual(batch)
    const children = childrenOf(decodedBatch)
    expect(children.map(({ call }) => call)).toEqual([payment, nested, transfer])
    expect(childrenOf(children[1])).toEqual([{ call: transfer, status: "opaque" }])
  })

  it("decodes a literal packed MultiSend vector and preserves zero destination", () => {
    // CALL + zero address + value 2 + data length 3 + aabbcc, without an encoder.
    const packed: Hex = ("0x00" +
      "0000000000000000000000000000000000000000" +
      "0000000000000000000000000000000000000000000000000000000000000002" +
      "0000000000000000000000000000000000000000000000000000000000000003" +
      "aabbcc") as Hex
    const batch = multiSend(packed)
    expect(batch.data.slice(0, 10)).toBe("0x8d80ff0a")
    expect(childrenOf(decodeTransactionCall(batch))).toEqual([
      {
        call: { to: zeroAddress, value: 2n, data: "0xaabbcc", operation: "call" },
        status: "opaque",
      },
    ])
  })

  it("accepts an empty MultiSend as an explicitly decoded empty batch", () => {
    expect(childrenOf(decodeTransactionCall(multiSend("0x")))).toEqual([])
  })

  it("preserves delegatecall entries in MultiSend", () => {
    const inner: TransactionCall = { ...transfer, operation: "delegatecall" }
    expect(childrenOf(decodeTransactionCall(multiSend(packCall(inner))))).toEqual([
      { call: inner, status: "opaque" },
    ])
  })

  it.each(["0x", "0x1234", "0xdeadbeef"] as const)("keeps unknown calldata %s opaque", (data) => {
    expect(decodeTransactionCall({ ...transfer, data }).status).toBe("opaque")
  })

  it("accepts uppercase hex without changing the original envelope", () => {
    const outer = safeCall(transfer)
    const uppercase = { ...outer, data: `0x${outer.data.slice(2).toUpperCase()}` as Hex }
    const result = decodeTransactionCall(uppercase)
    expect(result.call).toEqual(uppercase)
    expect(childrenOf(result)).toEqual([{ call: transfer, status: "opaque" }])
  })

  it.each(["0x6a761202", "0x6a7612020", "0x6a761202zz", "0x8d80ff0a"] as const)(
    "reports malformed recognized calldata %s as invalid",
    (data) => {
      const call = { ...transfer, data }
      expect(decodeTransactionCall(call)).toMatchObject({
        call,
        status: "invalid",
        decoder: "safe",
        error: expect.any(Error),
      })
    },
  )

  it("rejects unsupported Safe operations", () => {
    expect(decodeTransactionCall(safeCall(transfer, 2))).toMatchObject({
      status: "invalid",
      error: new Error("Invalid Safe operation: 2"),
    })
  })

  it("rejects a malformed later MultiSend entry without returning a partial batch", () => {
    const malformed = multiSend(concat([packCall(transfer), "0x00"]))
    const root = decodeTransactionCall(safeCall(malformed))
    expect(childrenOf(root)[0]).toMatchObject({
      call: malformed,
      status: "invalid",
      decoder: "safe",
    })
    expect(childrenOf(root)[0]).not.toHaveProperty("children")
  })

  it("rejects MultiSend data lengths exceeding remaining input, even beyond JS precision", () => {
    const packed = encodePacked(
      ["uint8", "address", "uint256", "uint256"],
      [0, TOKEN, 0n, (1n << 256n) - 1n],
    )
    expect(decodeTransactionCall(multiSend(packed))).toMatchObject({
      status: "invalid",
      error: new Error("Truncated Safe MultiSend data at byte 0"),
    })
  })

  it("rejects an invalid operation in a packed MultiSend entry", () => {
    const packed = encodePacked(["uint8", "address", "uint256", "uint256"], [2, TOKEN, 0n, 0n])
    expect(decodeTransactionCall(multiSend(packed))).toMatchObject({ status: "invalid" })
  })

  it("keeps valid siblings when an independently encoded child envelope is invalid", () => {
    const invalid = { ...transfer, data: "0x6a761202" as Hex }
    const batch = multiSend(concat([packCall(invalid), packCall(transfer)]))
    expect(childrenOf(decodeTransactionCall(batch)).map(({ status }) => status)).toEqual([
      "invalid",
      "opaque",
    ])
  })

  it("supports an address-scoped additional decoder that composes with Safe", () => {
    const inner = safeCall(transfer)
    const forwarderAbi = parseAbi(["function forward(address to, bytes data)"])
    const outer: TransactionCall = {
      to: RECIPIENT,
      value: 0n,
      operation: "call",
      data: encodeFunctionData({
        abi: forwarderAbi,
        functionName: "forward",
        args: [inner.to, inner.data],
      }),
    }
    const custom: TransactionCallDecoder = {
      name: "test-forwarder",
      decode: (call) =>
        call.to === RECIPIENT && call.data === outer.data
          ? { functionName: "forward", calls: [inner] }
          : null,
    }
    expect(decodeTransactionCall(outer).status).toBe("opaque")
    const result = decodeTransactionCall(outer, { decoders: [custom, safeTransactionCallDecoder] })
    expect(result).toMatchObject({ status: "decoded", decoder: "test-forwarder" })
    expect(childrenOf(childrenOf(result)[0])).toEqual([{ call: transfer, status: "opaque" }])
  })

  it("allows callers to disable defaults or scope Safe decoding to known addresses", () => {
    const outer = safeCall(transfer)
    expect(decodeTransactionCall(outer, { decoders: [] }).status).toBe("opaque")
    const scoped: TransactionCallDecoder = {
      ...safeTransactionCallDecoder,
      decode: (call) => (call.to === SAFE ? safeTransactionCallDecoder.decode(call) : null),
    }
    expect(decodeTransactionCall(outer, { decoders: [scoped] }).status).toBe("decoded")
    expect(decodeTransactionCall({ ...outer, to: TOKEN }, { decoders: [scoped] }).status).toBe(
      "opaque",
    )
  })

  it("does not try later decoders after a recognized malformed envelope", () => {
    const next = vi.fn(() => null)
    const result = decodeTransactionCall(
      { ...transfer, data: "0x6a761202" },
      {
        decoders: [safeTransactionCallDecoder, { name: "next", decode: next }],
      },
    )
    expect(result.status).toBe("invalid")
    expect(next).not.toHaveBeenCalled()
  })

  it("stops expanding at the configured depth and preserves the unresolved call", () => {
    const outer = safeCall(safeCall(transfer))
    expect(decodeTransactionCall(outer, { maxDepth: 0 })).toEqual({
      call: outer,
      status: "depth-limit",
    })
    expect(childrenOf(decodeTransactionCall(outer, { maxDepth: 1 }))).toEqual([
      { call: safeCall(transfer), status: "depth-limit" },
    ])
  })

  it("bounds a decoder that returns its own input instead of making progress", () => {
    const looping: TransactionCallDecoder = {
      name: "loop",
      decode: (call) => ({ functionName: "loop", calls: [call] }),
    }
    let node = decodeTransactionCall(transfer, { decoders: [looping] })
    let depth = 0
    while (node.status === "decoded") {
      node = node.children[0]
      depth++
    }
    expect(depth).toBe(32)
    expect(node).toEqual({ call: transfer, status: "depth-limit" })
  })

  it.each([-1, 1.5, Infinity, NaN])("rejects invalid maxDepth %s", (maxDepth) => {
    expect(() => decodeTransactionCall(transfer, { maxDepth })).toThrow("maxDepth")
  })
})
