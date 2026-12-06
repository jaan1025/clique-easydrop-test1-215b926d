import { describe, expect, it } from 'vitest';

import {
  isEvmAddress,
  isSolanaAddressFormat,
  isWalletAddress,
  normalizeEvmAddress,
  withNormalizedAddresses,
} from './address';

const MIXED_EVM = '0xAbC0000000000000000000000000000000000001';
const LOWER_EVM = '0xabc0000000000000000000000000000000000001';
const SOLANA = 'So11111111111111111111111111111111111111112';

// GOLDEN-LOCK: EVM-lowercasing is the typed boundary for exact-match backend
// lookups. Solana base58 is deliberately left untouched.
describe('normalizeEvmAddress (golden)', () => {
  it('lowercases a valid-format EVM address', () => {
    expect(normalizeEvmAddress(MIXED_EVM)).toBe(LOWER_EVM);
  });

  it('leaves Solana base58 untouched', () => {
    expect(normalizeEvmAddress(SOLANA)).toBe(SOLANA);
  });

  it('passes through undefined', () => {
    expect(normalizeEvmAddress(undefined)).toBeUndefined();
  });

  it('passes through a non-address string unchanged', () => {
    expect(normalizeEvmAddress('Not-An-Address')).toBe('Not-An-Address');
  });
});

describe('withNormalizedAddresses', () => {
  it('normalizes only the named EVM keys, leaves others alone', () => {
    const out = withNormalizedAddresses(
      { addr: MIXED_EVM, sol: SOLANA, count: 3, missing: undefined },
      ['addr', 'sol', 'missing'],
    );
    expect(out).toEqual({
      addr: LOWER_EVM,
      sol: SOLANA,
      count: 3,
      missing: undefined,
    });
  });
});

describe('format predicates', () => {
  it('isEvmAddress', () => {
    expect(isEvmAddress(MIXED_EVM)).toBe(true);
    expect(isEvmAddress(SOLANA)).toBe(false);
    expect(isEvmAddress('0x123')).toBe(false);
  });

  it('isSolanaAddressFormat', () => {
    expect(isSolanaAddressFormat(SOLANA)).toBe(true);
    expect(isSolanaAddressFormat(MIXED_EVM)).toBe(false);
    expect(isSolanaAddressFormat('0OIl')).toBe(false);
  });

  it('isWalletAddress accepts either format', () => {
    expect(isWalletAddress(MIXED_EVM)).toBe(true);
    expect(isWalletAddress(SOLANA)).toBe(true);
    expect(isWalletAddress('garbage')).toBe(false);
  });
});
