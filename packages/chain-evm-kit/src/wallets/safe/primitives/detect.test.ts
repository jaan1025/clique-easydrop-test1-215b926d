import { describe, expect, it, vi } from 'vitest';
import { isSafeAccount } from './detect';

// Characterization tests for `isSafeAccount`. The probe reads `getThreshold()`:
// resolves → the account IS a Safe (true); ANY throw (revert, non-contract) →
// not a Safe (false). We also pin the exact readContract call shape.

const ACCOUNT = '0xabc0000000000000000000000000000000000000' as `0x${string}`;

const client = (readContract: ReturnType<typeof vi.fn>) =>
  ({ readContract }) as unknown as import('viem').PublicClient;

describe('isSafeAccount', () => {
  it('returns true when getThreshold resolves', async () => {
    const readContract = vi.fn().mockResolvedValue(2n);
    expect(await isSafeAccount(ACCOUNT, client(readContract))).toBe(true);
    expect(readContract).toHaveBeenCalledWith({
      address: ACCOUNT,
      abi: expect.anything(),
      functionName: 'getThreshold',
    });
  });

  it('returns false when getThreshold throws (revert / non-contract)', async () => {
    const readContract = vi.fn(async () => {
      throw new Error('execution reverted');
    });
    expect(await isSafeAccount(ACCOUNT, client(readContract))).toBe(false);
  });
});
