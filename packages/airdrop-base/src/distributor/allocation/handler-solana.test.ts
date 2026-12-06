import { describe, expect, it } from 'vitest';
import { deriveSolanaHandlerHash } from './handler-solana';

// Golden lock for the Solana handler-hash arm. Vectors captured from the legacy
// `utils/handler.ts::getHandlerHash` BEFORE the refactor; these bytes feed the
// on-chain `merkle_distributor::claim` verify and the ACS co-signature input, so
// the preimage must never drift. The base58 branch is the arm's whole reason to
// exist (keccak of the raw 32 pubkey bytes, matching on-chain
// `hash(claimer.key().to_bytes())`); the other cases pin the delegation to the
// chain-free `deriveHandlerHash` as byte-identical.
describe('deriveSolanaHandlerHash (golden)', () => {
  it('EVM address → address-packed keccak (chain-free-arm-identical)', () => {
    expect(
      deriveSolanaHandlerHash('0x1111111111111111111111111111111111111111'),
    ).toBe('0xe2c07404b8c1df4c46226425cac68c28d27a766bbddce62309f36724839b22c0');
  });

  it('string identity → string-packed keccak (chain-free-arm-identical)', () => {
    expect(deriveSolanaHandlerHash('twitter:12345')).toBe(
      '0xe018545f916f0f89b52fee065c742962e400ca453bcfb1284f09b13105f23f5f',
    );
  });

  it('base58 Solana pubkey → keccak of raw 32 address bytes (on-chain match)', () => {
    expect(
      deriveSolanaHandlerHash('So11111111111111111111111111111111111111112'),
    ).toBe('0xeef105b86aab56b92d49925bcf996523b5d068a26f0aa8a116602fe5033ee3a1');
  });

  it('non-32-byte base58 string → string-packed (falls through, no pubkey branch)', () => {
    // Valid base58 but decodes to fewer than 32 bytes — must string-pack exactly
    // like the chain-free arm, NOT hash the decoded bytes.
    expect(deriveSolanaHandlerHash('abc')).toBe(
      '0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45',
    );
  });

  it('missing handler → 0x sentinel', () => {
    expect(deriveSolanaHandlerHash()).toBe('0x');
  });
});
