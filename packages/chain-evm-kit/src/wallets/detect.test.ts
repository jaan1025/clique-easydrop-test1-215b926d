import { describe, expect, it } from 'vitest';
import { detectEvmWalletKind } from './detect';

const pc = (readContract: unknown) =>
  ({ readContract }) as unknown as import('viem').PublicClient;

describe('detectEvmWalletKind', () => {
  it('safe when getThreshold resolves', async () => {
    expect(await detectEvmWalletKind('0xabc', pc(async () => 2n))).toBe('safe');
  });

  it('eoa when getThreshold reverts', async () => {
    expect(
      await detectEvmWalletKind(
        '0xabc',
        pc(async () => {
          throw new Error('revert');
        }),
      ),
    ).toBe('eoa');
  });
});
