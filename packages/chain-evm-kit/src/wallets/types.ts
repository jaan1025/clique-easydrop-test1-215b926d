import { type PublicClient } from 'viem';
import { type ClientRetryOptions } from '@airdrop/shared/utils';
import { type ErrorAbis } from '../errors/abis';

export type EvmWalletKind = 'eoa' | 'safe';

export type EvmTxHandle =
  | { kind: 'eoa'; hash: `0x${string}` }
  | {
      kind: 'safe';
      /**
       * The hash `write()` returned — which hash that IS depends on how the
       * Safe executes:
       *   - relayed execution (Safe relay sponsors gas): the internal
       *     safeTxHash; no on-chain tx exists yet.
       *   - self-execution (an owner submits and pays gas, e.g. a 1/n Safe):
       *     the on-chain execution tx hash itself.
       * Never treat it as either one specifically — `safeConfirm` resolves it
       * against BOTH identities of the execution event.
       */
      submittedHash: `0x${string}`;
      account: `0x${string}`;
      fromBlock: bigint;
    };

export interface EvmConfirmContext {
  publicClient: PublicClient;
  errorAbis?: ErrorAbis;
}

export interface SafeExecutionResult {
  onChainHash: `0x${string}`;
  success: boolean;
}

// --- signMessage strategy types ----------------------------------------------
// Homed here (beside the handle types) rather than in the dispatcher so the
// per-kind arms can import them without a dispatcher → arm type cycle.

/** The wallet's raw sign capability (e.g. wagmi `signMessageAsync`). */
export type EvmSignMessageFn = (message: string) => Promise<`0x${string}`>;

export interface EvmSignedMessage {
  /**
   * The signature to hand to the backend. For a Safe approved on-chain this is
   * the EMPTY `'0x'`: the ACS verifier calls `isValidSignature(eip191Hash, sig)`
   * on the Safe, and an empty `sig` routes to the `signedMessages` slot that
   * `SignMessageLib.signMessage` wrote (a non-empty sig would hit `checkSignatures`,
   * which requires the caller to be an owner — the backend eth_call is not).
   */
  signature: `0x${string}`;
  kind: EvmWalletKind;
}

export interface SignMessageParams {
  account: `0x${string}`;
  message: string;
  publicClient: PublicClient;
  signMessage: EvmSignMessageFn;
  /** Poll cadence/limits for the Safe on-chain path (forwarded to `clientRetry`). */
  pollOptions?: ClientRetryOptions;
}
