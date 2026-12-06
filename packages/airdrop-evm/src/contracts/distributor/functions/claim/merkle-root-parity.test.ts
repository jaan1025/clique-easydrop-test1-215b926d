import { describe, expect, it } from 'vitest';
import { encodePacked, keccak256, type Hash } from 'viem';
import { compareBytes32 } from '@airdrop/shared/utils';
import { computeMerkleRoot, deriveHandlerHash } from '@airdrop/airdrop-base/distributor';

/**
 * BEHAVIOR-PARITY: the on-chain root recompute inside the EVM `claim` function.
 *
 * LEGACY `main:.../distributor/functions/index.ts::claim` computed the root as
 *   getRoot(proof, handlerHash, amount)   // handlerHash already keccaked
 * where getRoot (main:.../utils/merkle.ts) seeds the leaf from its 2nd arg
 * DIRECTLY: keccak256(encodePacked(['bytes32','uint256'], [handlerHash, amount])).
 *
 * The public raw-handler helper and the wire-hash claim path must both preserve
 * these static bytes. Dynamic handler coverage lives in claim.test.ts.
 */

// Verbatim re-implementation of the legacy getRoot (main:.../utils/merkle.ts).
const legacyGetRoot = (
  proof: `0x${string}`[],
  handlerHash: Hash,
  amount: bigint,
): Hash =>
  proof.reduce(
    (acc, p) =>
      keccak256(
        encodePacked(
          ['bytes32', 'bytes32'],
          [acc, p].sort(compareBytes32) as [`0x${string}`, `0x${string}`],
        ),
      ),
    keccak256(encodePacked(['bytes32', 'uint256'], [handlerHash, amount])),
  );

// Verbatim re-implementation of the legacy getHandlerHash (main:.../utils/hash.ts).
const legacyGetHandlerHash = (handler?: string): Hash => {
  if (!handler) return '0x' as Hash;
  // isAddress branch: a 20-byte hex address packs as 'address'.
  const isAddr = /^0x[0-9a-fA-F]{40}$/.test(handler);
  return isAddr
    ? keccak256(encodePacked(['address'], [handler as `0x${string}`]))
    : keccak256(encodePacked(['string'], [handler]));
};

const ADDR = '0x1111111111111111111111111111111111111111';
const PROOF: `0x${string}`[] = [
  `0x${'aa'.repeat(32)}`,
  `0x${'02'.repeat(32)}`,
];

describe('EVM claim root — new computeMerkleRoot matches legacy getRoot(getHandlerHash(...))', () => {
  it('handler hash derivation matches the legacy getHandlerHash for an address', () => {
    expect(deriveHandlerHash(ADDR)).toBe(legacyGetHandlerHash(ADDR));
  });

  it('handler hash derivation matches for a non-address identifier', () => {
    expect(deriveHandlerHash('twitter:42')).toBe(legacyGetHandlerHash('twitter:42'));
  });

  it('root (empty proof / leaf only) matches the legacy fold', () => {
    const amount = 1000n;
    const newRoot = computeMerkleRoot('evm', { proof: [], handler: ADDR, amount });
    const oldRoot = legacyGetRoot([], legacyGetHandlerHash(ADDR), amount);
    expect(newRoot).toBe(oldRoot);
  });

  it('root (with proof) matches the legacy fold', () => {
    const amount = 123456789n;
    const newRoot = computeMerkleRoot('evm', { proof: PROOF, handler: ADDR, amount });
    const oldRoot = legacyGetRoot(PROOF, legacyGetHandlerHash(ADDR), amount);
    expect(newRoot).toBe(oldRoot);
  });

  it('root matches for a non-address (string) handler', () => {
    const amount = 7n;
    const handler = 'discord:9001';
    const newRoot = computeMerkleRoot('evm', { proof: PROOF, handler, amount });
    const oldRoot = legacyGetRoot(PROOF, legacyGetHandlerHash(handler), amount);
    expect(newRoot).toBe(oldRoot);
  });
});
