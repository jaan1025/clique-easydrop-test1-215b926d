import {
  decodeAbiParameters,
  decodeFunctionData,
  getAddress,
  hexToBigInt,
  size,
  slice,
  toFunctionSelector,
  zeroHash,
  type Address,
  type Hex,
} from "viem"
import type { TransactionCall, TransactionCallDecoder } from "./call-types"

// ERC-7710 interface used by MetaMask DelegationManager v1.3.0:
// https://github.com/MetaMask/delegation-framework/blob/v1.3.0/src/DelegationManager.sol
const delegationAbi = [
  {
    type: "function",
    name: "redeemDelegations",
    stateMutability: "nonpayable",
    inputs: [
      { name: "permissionContexts", type: "bytes[]" },
      { name: "modes", type: "bytes32[]" },
      { name: "executionCallDatas", type: "bytes[]" },
    ],
    outputs: [],
  },
] as const
const delegationSelector = toFunctionSelector(delegationAbi[0])
const batchMode = `0x01${"00".repeat(31)}`
const executionBatchAbi = [
  {
    type: "tuple[]",
    components: [
      { name: "target", type: "address" },
      { name: "value", type: "uint256" },
      { name: "callData", type: "bytes" },
    ],
  },
] as const

function decodeExecution(mode: Hex, data: Hex): readonly TransactionCall[] {
  // Default modes revert the whole execution on failure. TRY/custom modes can
  // skip children and cannot use the same positional call-to-event attribution.
  if (mode === zeroHash) {
    // ERC-7579 single execution packs target(20) + value(32) + calldata.
    if (size(data) < 52) throw new Error("Truncated delegation single execution")
    return [
      {
        to: getAddress(slice(data, 0, 20)),
        value: hexToBigInt(slice(data, 20, 52)),
        data: size(data) === 52 ? "0x" : slice(data, 52),
        operation: "call",
      },
    ]
  }
  if (mode === batchMode) {
    const [executions]: readonly [readonly { target: Address; value: bigint; callData: Hex }[]] =
      decodeAbiParameters(executionBatchAbi, data)
    return executions.map(({ target, value, callData }) => ({
      to: target,
      value,
      data: callData,
      operation: "call",
    }))
  }
  throw new Error(`Unsupported delegation execution mode: ${mode}`)
}

/** Decode explicit executions only; permissions and execution outcomes remain the caller's concern. */
export const delegationTransactionCallDecoder: TransactionCallDecoder = {
  name: "delegation",
  decode: ({ data }) => {
    const normalizedData = data.toLowerCase() as Hex
    if (normalizedData.slice(0, 10) !== delegationSelector) return null
    if (!/^0x(?:[0-9a-f]{2})*$/.test(normalizedData)) {
      throw new Error("Invalid delegation calldata hex")
    }
    const { functionName, args } = decodeFunctionData({
      abi: delegationAbi,
      data: normalizedData,
    })
    const [contexts, modes, executions]: readonly [readonly Hex[], readonly Hex[], readonly Hex[]] =
      args
    if (contexts.length !== modes.length || modes.length !== executions.length) {
      throw new Error("Delegation context, mode and execution counts differ")
    }
    return {
      functionName,
      calls: executions.flatMap((execution, index) => decodeExecution(modes[index]!, execution)),
    }
  },
}
