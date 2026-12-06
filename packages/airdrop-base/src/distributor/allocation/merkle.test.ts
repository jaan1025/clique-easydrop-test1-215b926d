import { describe, expect, it } from 'vitest';
import { deriveHandlerHash } from './handler';
import { evmLeaf } from './leaf-evm';
import { solanaLeaf } from './leaf-solana';
import { foldRoot } from './root';
import {
  computeMerkleLeaf,
  computeMerkleRoot,
  computeMerkleRootFromHash,
} from './merkle';

const ADDR = '0x1111111111111111111111111111111111111111';
const HANDLER_HASH_ADDR =
  '0xe2c07404b8c1df4c46226425cac68c28d27a766bbddce62309f36724839b22c0';

describe('deriveHandlerHash [golden-test]', () => {
  it('hashes an EVM address as address-packed', () => {
    expect(deriveHandlerHash(ADDR)).toBe(HANDLER_HASH_ADDR);
  });
  it('hashes a non-address handler as string-packed', () => {
    expect(deriveHandlerHash('twitter:12345')).toBe(
      '0xe018545f916f0f89b52fee065c742962e400ca453bcfb1284f09b13105f23f5f',
    );
  });
  it('returns 0x for a missing handler', () => {
    expect(deriveHandlerHash()).toBe('0x');
  });
});

describe('evmLeaf [golden-test]', () => {
  it('keccak of bytes32 ‖ uint256(BE)', () => {
    expect(evmLeaf(HANDLER_HASH_ADDR, 1_000_000_000_000_000_000n)).toBe(
      '0x1d1547eb6b9664039fd8a97e60be2b657bea183ee1f5e7b498da09340607c806',
    );
  });
});

describe('solanaLeaf [golden-test]', () => {
  it('keccak of 40-byte handlerHash ‖ u64-LE amount', () => {
    expect(solanaLeaf(HANDLER_HASH_ADDR, 1_000_000n)).toBe(
      '0x4472b2ceccfb03f0b8ae4897f3d817618a867ead51cecfd69c4b10c25c4fc5e8',
    );
  });
});

describe('foldRoot [golden-test]', () => {
  const proof: `0x${string}`[] = [
    '0x2222222222222222222222222222222222222222222222222222222222222222',
    '0x0333333333333333333333333333333333333333333333333333333333333333',
  ];
  it('folds the sorted-pair into the root', () => {
    const leaf = evmLeaf(HANDLER_HASH_ADDR, 1_000_000_000_000_000_000n);
    expect(foldRoot(leaf, proof)).toBe(
      '0x96a40f94f0bcbe7608d907149d18bf42941411fe8a4366c5934045c4fa3d6843',
    );
  });
});

describe('merkle facade dispatch', () => {
  it('computeMerkleLeaf routes to the chain leaf', () => {
    expect(
      computeMerkleLeaf('evm', {
        handlerHash: HANDLER_HASH_ADDR,
        amount: 1_000_000_000_000_000_000n,
      }),
    ).toBe(
      '0x1d1547eb6b9664039fd8a97e60be2b657bea183ee1f5e7b498da09340607c806',
    );
    expect(
      computeMerkleLeaf('solana', {
        handlerHash: HANDLER_HASH_ADDR,
        amount: 1_000_000n,
      }),
    ).toBe(
      '0x4472b2ceccfb03f0b8ae4897f3d817618a867ead51cecfd69c4b10c25c4fc5e8',
    );
  });

  it('computeMerkleRoot composes leaf + fold (matches legacy EVM getRoot)', () => {
    const proof: `0x${string}`[] = [
      '0x2222222222222222222222222222222222222222222222222222222222222222',
      '0x0333333333333333333333333333333333333333333333333333333333333333',
    ];
    expect(
      computeMerkleRoot('evm', {
        proof,
        handler: ADDR,
        amount: 1_000_000_000_000_000_000n,
      }),
    ).toBe(
      '0x96a40f94f0bcbe7608d907149d18bf42941411fe8a4366c5934045c4fa3d6843',
    );
  });

  it.each([
    [
      'evm',
      1_000_000_000_000_000_000n,
      '0x1d1547eb6b9664039fd8a97e60be2b657bea183ee1f5e7b498da09340607c806',
      '0x96a40f94f0bcbe7608d907149d18bf42941411fe8a4366c5934045c4fa3d6843',
    ],
    [
      'solana',
      1_000_000n,
      '0x4472b2ceccfb03f0b8ae4897f3d817618a867ead51cecfd69c4b10c25c4fc5e8',
      '0x469ade5aa6a8c479ff83869a07575e25436e81aac9e57fcecfb22c82654488a1',
    ],
  ] as const)(
    'preserves %s wire-hash roots with empty and nonempty proofs',
    (chainKind, amount, leaf, root) => {
      const input = { handlerHash: HANDLER_HASH_ADDR, amount } as const;
      expect(
        computeMerkleRootFromHash(chainKind, { ...input, proof: [] }),
      ).toBe(leaf);
      expect(
        computeMerkleRootFromHash(chainKind, {
          ...input,
          proof: [
            '0x2222222222222222222222222222222222222222222222222222222222222222',
            '0x0333333333333333333333333333333333333333333333333333333333333333',
          ],
        }),
      ).toBe(root);
    },
  );
});
