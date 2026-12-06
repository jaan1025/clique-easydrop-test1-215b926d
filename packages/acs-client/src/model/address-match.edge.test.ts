import { describe, expect, it } from 'vitest';
import { addressesMatch } from './address-match';

// Characterization tests pinning the per-chain address-equality dispatch:
// EVM compares case-insensitively (handlers lowercased for ACS exact-match,
// wallets may be checksummed); Solana base58 compares exactly (never lowered).
describe('addressesMatch', () => {
  it('EVM: matches case-insensitively (checksummed vs lowercased)', () => {
    expect(
      addressesMatch(
        'evm',
        '0xABCDEF0000000000000000000000000000000001',
        '0xabcdef0000000000000000000000000000000001',
      ),
    ).toBe(true);
  });

  it('EVM: same case still matches', () => {
    expect(addressesMatch('evm', '0xabc', '0xabc')).toBe(true);
  });

  it('EVM: different addresses do not match', () => {
    expect(addressesMatch('evm', '0xabc', '0xdef')).toBe(false);
  });

  it('Solana: matches only on exact base58 (never lowercased)', () => {
    expect(addressesMatch('solana', 'AbCdEf', 'AbCdEf')).toBe(true);
    expect(addressesMatch('solana', 'abcdef', 'AbCdEf')).toBe(false);
  });

  it('never matches when either side is missing', () => {
    expect(addressesMatch('evm', undefined, '0x1')).toBe(false);
    expect(addressesMatch('evm', '0x1', undefined)).toBe(false);
    expect(addressesMatch('solana', undefined, 'AbC')).toBe(false);
    expect(addressesMatch('solana', 'AbC', undefined)).toBe(false);
    expect(addressesMatch('solana', undefined, undefined)).toBe(false);
  });

  it('empty string counts as missing (guard stays closed)', () => {
    // `!connected || !handler` treats '' as falsy → never a match.
    expect(addressesMatch('evm', '', '0x1')).toBe(false);
    expect(addressesMatch('solana', 'AbC', '')).toBe(false);
  });
});
