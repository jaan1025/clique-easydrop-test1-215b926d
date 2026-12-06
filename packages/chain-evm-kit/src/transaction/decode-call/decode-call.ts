import { delegationTransactionCallDecoder } from "./delegation-call-decoder"
import { safeTransactionCallDecoder } from "./safe-call-decoder"
import type {
  DecodedTransactionCall,
  DecodeTransactionCallOptions,
  TransactionCall,
} from "./call-types"

/**
 * Expand known calldata envelopes into a tree, without RPC or tracing.
 * Recognition describes a byte format, not contract identity or execution success.
 * Unknown calls stay opaque; malformed envelopes never fall through to another decoder.
 */
export const decodeTransactionCall = (
  call: TransactionCall,
  {
    decoders = [safeTransactionCallDecoder, delegationTransactionCallDecoder],
    maxDepth = 32,
  }: DecodeTransactionCallOptions = {},
): DecodedTransactionCall => {
  if (!Number.isSafeInteger(maxDepth) || maxDepth < 0) {
    throw new Error("maxDepth must be a non-negative safe integer")
  }

  const expand = (current: TransactionCall, depth: number): DecodedTransactionCall => {
    if (depth >= maxDepth) return { call: current, status: "depth-limit" }

    for (const decoder of decoders) {
      let decoded
      try {
        decoded = decoder.decode(current)
      } catch (error) {
        return { call: current, status: "invalid", decoder: decoder.name, error }
      }
      if (decoded === null) continue

      return {
        call: current,
        status: "decoded",
        decoder: decoder.name,
        functionName: decoded.functionName,
        children: decoded.calls.map((child) => expand(child, depth + 1)),
      }
    }

    return { call: current, status: "opaque" }
  }

  return expand(call, 0)
}
