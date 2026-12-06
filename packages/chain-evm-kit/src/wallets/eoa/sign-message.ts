import { assertNotAborted } from '@airdrop/shared/utils';
import { type EvmSignedMessage, type EvmSignMessageFn } from '../types';

/**
 * A raw personal_sign can never legitimately resolve empty — `'0x'` means a
 * smart account echoed instead of signing (a Safe reached outside the
 * smart-account path, e.g. misclassified by a transient RPC failure or signing
 * on a chain the wagmi config doesn't know). Caching that echo would poison
 * the caller's signature cache with an unverifiable entry.
 *
 * Callers of raw wallet signing can reuse this guard before accepting a result.
 */
export const assertNonEmptySignature = (
  signature: `0x${string}`,
): `0x${string}` => {
  if (!signature || signature === '0x') {
    throw new Error('Wallet returned an empty signature');
  }
  return signature;
};

export interface EoaSignMessageParams {
  message: string;
  signMessage: EvmSignMessageFn;
  signal?: AbortSignal;
}

/**
 * The `eoa` wallet kind's signMessage strategy: delegate straight to the
 * wallet's raw sign capability. The trivial kind — no on-chain scheme, just an
 * off-chain personal_sign — guarded only against a post-abort resolve and an
 * empty (smart-account echo) signature.
 */
export const eoaSignMessage = async (
  params: EoaSignMessageParams,
): Promise<EvmSignedMessage> => {
  const { message, signMessage, signal } = params;
  assertNotAborted(signal);
  const signature = await signMessage(message);
  // The wallet prompt cannot be canceled — reject a signature resolving
  // after abort instead of handing it back (mirrors the Solana leaves).
  assertNotAborted(signal);
  return { signature: assertNonEmptySignature(signature), kind: 'eoa' };
};
