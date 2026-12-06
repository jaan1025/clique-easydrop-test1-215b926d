import { describe, expect, it } from 'vitest';
import { computeMerkleRoot, deriveHandlerHash } from '@airdrop/airdrop-base/distributor';

// The Merkle leaf/root + handler-hash byte contracts were lifted out of this
// package into `@airdrop/airdrop-base/distributor` (the leak fix). These golden
// vectors are the CURRENT chains-evm output captured before the move; the kernel
// EVM arm must reproduce them byte-for-byte.

describe('airdrop-base EVM Merkle arm — parity with legacy chains-evm bytes', () => {
  const addr = '0x1111111111111111111111111111111111111111';

  it('deriveHandlerHash for an EVM address', () => {
    expect(deriveHandlerHash(addr)).toBe(
      '0xe2c07404b8c1df4c46226425cac68c28d27a766bbddce62309f36724839b22c0',
    );
  });

  it('deriveHandlerHash for a non-address identifier', () => {
    expect(deriveHandlerHash('twitter:12345')).toBe(
      '0xe018545f916f0f89b52fee065c742962e400ca453bcfb1284f09b13105f23f5f',
    );
  });

  it('deriveHandlerHash for empty handler', () => {
    expect(deriveHandlerHash(undefined)).toBe('0x');
  });

  it('computeMerkleRoot with empty proof (leaf only)', () => {
    expect(
      computeMerkleRoot('evm', { proof: [], handler: addr, amount: 1000n }),
    ).toBe('0xa2b4b908e088277d326a68823c1b1c13c6c8526aeeed4dc4693726c282ddccd7');
  });

  it('computeMerkleRoot with a proof', () => {
    expect(
      computeMerkleRoot('evm', {
        proof: [`0x${'aa'.repeat(32)}`, `0x${'02'.repeat(32)}`],
        handler: addr,
        amount: 1000n,
      }),
    ).toBe('0x4823a5f0f9127cba10a0689032b4a106dbcbff685bb3c95867a0e7461d8ec61b');
  });
});
