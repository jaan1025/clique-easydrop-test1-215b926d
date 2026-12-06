import { describe, expect, it } from 'vitest';
import { strategyShare } from './split';

// Contract mirrors: EVM `_amount.mulWad(proportion)` (WAD 1e18), Solana
// `calculate_hook_amount` (`amount * proportion / WAD`, WAD 1e9). Both floor.
describe('strategyShare', () => {
  it('EVM: amount * proportion / 1e18, floored', () => {
    expect(strategyShare(100n, 4n * 10n ** 17n, 'evm')).toBe(40n);
    // 10 * (1e18/3) / 1e18 = 3.33… → 3
    expect(strategyShare(10n, 333_333_333_333_333_333n, 'evm')).toBe(3n);
  });

  it('Solana: amount * proportion / 1e9, floored', () => {
    expect(strategyShare(100n, 400_000_000n, 'solana')).toBe(40n);
    expect(strategyShare(10n, 333_333_333n, 'solana')).toBe(3n);
  });

  it('full proportion is the identity; zero proportion is zero', () => {
    expect(strategyShare(12_345n, 10n ** 18n, 'evm')).toBe(12_345n);
    expect(strategyShare(12_345n, 0n, 'solana')).toBe(0n);
  });
});
