import type { Address, Hex } from "viem"

/** An encoded call, not evidence of an executed call. */
export interface TransactionCall {
  /** Encoded destination/code address; not the storage context for delegatecall. */
  readonly to: Address
  readonly data: Hex
  /** Encoded value. Delegatecall ignores this field and inherits msg.value. */
  readonly value: bigint
  readonly operation: "call" | "delegatecall"
}

export interface TransactionCallDecoder {
  readonly name: string
  /**
   * Return null for an unrecognized envelope; throw for a recognized but invalid
   * payload. Match addresses here too if the caller requires contract identity.
   * Return only explicitly encoded children, in their encoded order.
   */
  readonly decode: (call: TransactionCall) => {
    readonly functionName: string
    readonly calls: readonly TransactionCall[]
  } | null
}

export type DecodedTransactionCall = { readonly call: TransactionCall } & (
  | {
      readonly status: "decoded"
      readonly decoder: string
      readonly functionName: string
      readonly children: readonly DecodedTransactionCall[]
    }
  | {
      /** May be a direct business call OR an unsupported wrapper. */
      readonly status: "opaque"
    }
  | {
      readonly status: "invalid"
      readonly decoder: string
      readonly error: unknown
    }
  | {
      readonly status: "depth-limit"
    }
)

export interface DecodeTransactionCallOptions {
  /** Ordered decoders; the first match wins. Replaces the built-in Safe and delegation decoders. */
  readonly decoders?: readonly TransactionCallDecoder[]
  /** Maximum envelope nesting to expand; defaults to 32. Zero keeps only the root. */
  readonly maxDepth?: number
}
