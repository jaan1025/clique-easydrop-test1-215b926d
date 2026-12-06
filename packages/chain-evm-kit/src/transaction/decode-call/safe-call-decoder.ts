import {
  decodeFunctionData,
  getAddress,
  hexToBigInt,
  size,
  slice,
  toFunctionSelector,
  type Hex,
} from "viem"
import type { TransactionCall, TransactionCallDecoder } from "./call-types"

// Safe / ModuleManager / MultiSend calldata formats, checked against v1.4.1 and
// v1.5.0: https://github.com/safe-global/safe-smart-account/tree/v1.5.0/contracts
const safeCallInputs = [
  { name: "to", type: "address" },
  { name: "value", type: "uint256" },
  { name: "data", type: "bytes" },
  { name: "operation", type: "uint8" },
] as const

const safeExecutionAbi = [
  {
    type: "function",
    name: "execTransaction",
    stateMutability: "payable",
    inputs: [
      ...safeCallInputs,
      { name: "safeTxGas", type: "uint256" },
      { name: "baseGas", type: "uint256" },
      { name: "gasPrice", type: "uint256" },
      { name: "gasToken", type: "address" },
      { name: "refundReceiver", type: "address" },
      { name: "signatures", type: "bytes" },
    ],
    outputs: [{ name: "success", type: "bool" }],
  },
  {
    type: "function",
    name: "execTransactionFromModule",
    stateMutability: "nonpayable",
    inputs: safeCallInputs,
    outputs: [{ name: "success", type: "bool" }],
  },
  {
    type: "function",
    name: "execTransactionFromModuleReturnData",
    stateMutability: "nonpayable",
    inputs: safeCallInputs,
    outputs: [
      { name: "success", type: "bool" },
      { name: "returnData", type: "bytes" },
    ],
  },
  {
    type: "function",
    name: "multiSend",
    stateMutability: "payable",
    inputs: [{ name: "transactions", type: "bytes" }],
    outputs: [],
  },
] as const

const safeSelectors = new Set(safeExecutionAbi.map((item) => toFunctionSelector(item)))

const decodeOperation = (operation: number): TransactionCall["operation"] => {
  if (operation === 0) return "call"
  if (operation === 1) return "delegatecall"
  throw new Error(`Invalid Safe operation: ${operation}`)
}

const decodeMultiSend = (transactions: Hex): readonly TransactionCall[] => {
  const calls: TransactionCall[] = []
  const length = size(transactions)
  let offset = 0

  // Packed entries: operation(1) + to(20) + value(32) + dataLength(32) + data(N).
  // Refuse partial batches; an invalid later entry must not hide behind valid ones.
  while (offset < length) {
    if (length - offset < 85) {
      throw new Error(`Truncated Safe MultiSend header at byte ${offset}`)
    }
    const operation = decodeOperation(Number(hexToBigInt(slice(transactions, offset, offset + 1))))
    const to = getAddress(slice(transactions, offset + 1, offset + 21))
    const value = hexToBigInt(slice(transactions, offset + 21, offset + 53))
    const dataLength = hexToBigInt(slice(transactions, offset + 53, offset + 85))
    const dataStart = offset + 85
    if (dataLength > BigInt(length - dataStart)) {
      throw new Error(`Truncated Safe MultiSend data at byte ${offset}`)
    }
    // Convert only after bounding against the actual input; uint256 may exceed JS precision.
    const dataEnd = dataStart + Number(dataLength)
    calls.push({ to, value, data: slice(transactions, dataStart, dataEnd), operation })
    offset = dataEnd
  }

  return calls
}

/**
 * Recognizes Safe execution and MultiSend calldata by selector, without attesting
 * the destination's bytecode. MultiSendCallOnly uses the same byte format; its
 * restrictions and all execution outcomes are outside this parser's scope.
 */
export const safeTransactionCallDecoder: TransactionCallDecoder = {
  name: "safe",
  decode: ({ data }) => {
    const normalizedData = data.toLowerCase() as Hex
    if (!safeSelectors.has(normalizedData.slice(0, 10) as Hex)) return null
    if (!/^0x(?:[0-9a-f]{2})*$/.test(normalizedData)) {
      throw new Error("Invalid Safe calldata hex")
    }

    const decoded = decodeFunctionData({ abi: safeExecutionAbi, data: normalizedData })
    if (decoded.functionName === "multiSend") {
      return { functionName: decoded.functionName, calls: decodeMultiSend(decoded.args[0]) }
    }

    const [to, value, innerData, operation] = decoded.args
    return {
      functionName: decoded.functionName,
      calls: [{ to, value, data: innerData, operation: decodeOperation(operation) }],
    }
  },
}
