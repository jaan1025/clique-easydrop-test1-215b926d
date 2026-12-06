import { match } from '@airdrop/shared/utils';
import type { ChainKind } from '@airdrop/acs-client/model';
import { deriveHandlerHash } from './handler';
import { deriveSolanaHandlerHash } from './handler-solana';
import { evmLeaf } from './leaf-evm';
import { solanaLeaf } from './leaf-solana';
import { foldRoot } from './root';

export interface MerkleLeafInput {
  handlerHash: `0x${string}`;
  /** Allocation amount in raw token units. */
  amount: bigint;
}

export interface MerkleRootInput {
  /** Merkle proof from the public `/allocations` endpoint. */
  proof: `0x${string}`[];
  /** The allocation address-handler. */
  handler: string;
  /** EVM dynamic recipients use the original UTF-8 handler. */
  dynamicRecipient?: boolean;
  /** Allocation amount in raw token units. */
  amount: bigint;
}

export function computeMerkleLeaf(
  chainKind: ChainKind,
  input: MerkleLeafInput,
): `0x${string}` {
  return match(chainKind, {
    evm: () => evmLeaf(input.handlerHash, input.amount),
    solana: () => solanaLeaf(input.handlerHash, input.amount),
  });
}

/** Recompute from the exact wire hash; transaction fee lookup must use the same leaf as the claim. */
export function computeMerkleRootFromHash(
  chainKind: ChainKind,
  input: MerkleLeafInput & { proof: `0x${string}`[] },
): `0x${string}` {
  const leaf = computeMerkleLeaf(chainKind, input);
  return foldRoot(leaf, input.proof);
}

export function computeMerkleRoot(
  chainKind: ChainKind,
  input: MerkleRootInput,
): `0x${string}` {
  // Solana pubkeys hash as raw 32 bytes; EVM dynamic identities hash as UTF-8.
  const handlerHash = match(chainKind, {
    evm: () => deriveHandlerHash(input.handler, input.dynamicRecipient),
    solana: () => deriveSolanaHandlerHash(input.handler),
  });
  return computeMerkleRootFromHash(chainKind, {
    handlerHash,
    amount: input.amount,
    proof: input.proof,
  });
}
