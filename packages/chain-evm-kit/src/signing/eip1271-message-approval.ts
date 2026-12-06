import { hashMessage, type PublicClient } from 'viem';
import { clientRetry, type ClientRetryOptions } from '@airdrop/shared/utils';

/** EIP-1271 success magic: `bytes4(keccak256("isValidSignature(bytes32,bytes)"))`. */
const EIP1271_MAGIC_VALUE = '0x1626ba7e';

// Legacy Safes (<1.3.0) predate this bytes32 overload — on them the probe
// reverts forever, and only the raced wallet prompt can win.
const EIP1271_ABI = [
  {
    name: 'isValidSignature',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: '_dataHash', type: 'bytes32' },
      { name: '_signature', type: 'bytes' },
    ],
    outputs: [{ type: 'bytes4' }],
  },
] as const;

/** The inputs of one EIP-1271 approval probe (the poll minus its cadence). */
export interface Eip1271MessageProbeParams {
  publicClient: PublicClient;
  /**
   * The EIP-1271 verifier contract — the account that attests validity via
   * `isValidSignature`. For a Safe, the Safe (smart account) address itself.
   */
  verifier: `0x${string}`;
  /** The raw message the verifier was asked to attest. */
  message: string;
}

export interface WaitForEip1271MessageApprovalParams
  extends Eip1271MessageProbeParams {
  /** Poll cadence/limits — visibility-aware `clientRetry` defaults (5s active / 30s background / 5h max). */
  pollOptions?: ClientRetryOptions;
}

/**
 * One approval probe; throws while unapproved (`clientRetry`'s keep-polling
 * signal).
 *
 * Hash semantics (verified against Safe's CompatibilityFallbackHandler +
 * SignMessageLib sources): the dataHash an off-chain verifier passes is the
 * EIP-191 personal-message hash of the RAW message (viem `hashMessage`) — NOT
 * the safeMessageHash. The handler wraps `abi.encode(dataHash)` into the Safe's
 * EIP-712 SafeMessage hash itself and, for an EMPTY signature, requires the
 * `signedMessages` slot that `SignMessageLib.signMessage` wrote.
 */
const assertEip1271MessageApproved = async (
  params: Eip1271MessageProbeParams,
): Promise<void> => {
  const { publicClient, verifier, message } = params;
  // While unapproved, the Safe handler REVERTS ("Hash not approved") rather
  // than returning a non-magic value — either way, the throw means "not yet".
  const result = await publicClient.readContract({
    address: verifier,
    abi: EIP1271_ABI,
    functionName: 'isValidSignature',
    args: [hashMessage(message), '0x'],
  });
  if (result !== EIP1271_MAGIC_VALUE) {
    throw new Error('Safe message not approved on-chain yet');
  }
};

/** One-shot probe: is the message already approved on-chain? Never throws. */
export const isEip1271MessageApproved = async (
  params: Eip1271MessageProbeParams,
): Promise<boolean> => {
  try {
    await assertEip1271MessageApproved(params);
    return true;
  } catch {
    return false;
  }
};

/**
 * Polls `isValidSignature(bytes32,bytes)` on the verifier until the message is
 * approved on-chain (a Safe does this via a SignMessageLib delegatecall), then
 * resolves. Rejects on `pollOptions.maxDuration` timeout (wrapped with Safe
 * context, the raw timeout as `cause`) or `pollOptions.signal` abort.
 */
export const waitForEip1271MessageApproval = async (
  params: WaitForEip1271MessageApprovalParams,
): Promise<void> => {
  const { pollOptions, ...probe } = params;
  try {
    await clientRetry(() => assertEip1271MessageApproved(probe), pollOptions);
  } catch (error) {
    // clientRetry rejects only on abort or timeout (probe throws keep it
    // polling); re-shape the bare 5h-timeout into an actionable Safe message.
    if (
      error instanceof Error &&
      error.message === 'Client retry timeout exceeded'
    ) {
      throw new Error(
        'Safe message approval was not detected on-chain within the timeout — the Safe transaction may still be pending',
        { cause: error },
      );
    }
    throw error;
  }
};
