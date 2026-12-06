import { describe, expect, it } from 'vitest';

import {
  isEvmAddress,
  isSolanaAddressFormat,
  isWalletAddress,
  normalizeEvmAddress,
  withNormalizedAddresses,
} from './address';

/**
 * EDGE-CASE characterization. `address.test.ts` covers the happy paths; this
 * file pins the FORMAT boundaries (regex length limits, the base58 excluded
 * chars) and `withNormalizedAddresses`'s non-string passthrough — the branch
 * that decides whether a value is touched at all.
 */

const FORTY = 'a'.repeat(40);

describe('isEvmAddress (0x + exactly 40 hex)', () => {
  it('requires exactly 40 hex chars after 0x', () => {
    expect(isEvmAddress(`0x${'a'.repeat(39)}`)).toBe(false); // one short
    expect(isEvmAddress(`0x${FORTY}`)).toBe(true); // exact
    expect(isEvmAddress(`0x${'a'.repeat(41)}`)).toBe(false); // one long
  });

  it('is case-insensitive on the hex body but the 0x prefix is lowercase-only', () => {
    expect(isEvmAddress(`0x${'AbCdEf'}${'0'.repeat(34)}`)).toBe(true);
    expect(isEvmAddress(`0X${FORTY}`)).toBe(false); // uppercase X prefix rejected
  });

  it('rejects non-hex bodies, missing prefix, and empty', () => {
    expect(isEvmAddress(`0x${'g'.repeat(40)}`)).toBe(false); // g is not hex
    expect(isEvmAddress(FORTY)).toBe(false); // no 0x
    expect(isEvmAddress('')).toBe(false);
  });
});

describe('isSolanaAddressFormat (base58, length 32-44)', () => {
  it('enforces the 32..44 length window', () => {
    expect(isSolanaAddressFormat('1'.repeat(31))).toBe(false); // below
    expect(isSolanaAddressFormat('1'.repeat(32))).toBe(true); // lower bound
    expect(isSolanaAddressFormat('1'.repeat(44))).toBe(true); // upper bound
    expect(isSolanaAddressFormat('1'.repeat(45))).toBe(false); // above
  });

  it('excludes the ambiguous base58 chars 0 O I l', () => {
    expect(isSolanaAddressFormat('0'.repeat(32))).toBe(false);
    expect(isSolanaAddressFormat('O'.repeat(32))).toBe(false);
    expect(isSolanaAddressFormat('I'.repeat(32))).toBe(false);
    expect(isSolanaAddressFormat('l'.repeat(32))).toBe(false);
  });

  it('empty string is not a Solana address', () => {
    expect(isSolanaAddressFormat('')).toBe(false);
  });
});

describe('isWalletAddress (EVM OR Solana)', () => {
  it('true for either format, false for neither', () => {
    expect(isWalletAddress(`0x${FORTY}`)).toBe(true);
    expect(isWalletAddress('1'.repeat(32))).toBe(true);
    expect(isWalletAddress('')).toBe(false);
    expect(isWalletAddress('0x123')).toBe(false);
  });
});

describe('normalizeEvmAddress (only valid-format EVM is lowercased)', () => {
  it('lowercases only when the FULL format matches', () => {
    expect(normalizeEvmAddress(`0x${'AB'.repeat(20)}`)).toBe(`0x${'ab'.repeat(20)}`);
    // A too-short hex string does NOT match the format → passed through as-is
    // (NOT lowercased), so the original casing survives.
    expect(normalizeEvmAddress('0xABC')).toBe('0xABC');
  });

  it('leaves a base58 Solana address untouched even if it has hex-ish casing', () => {
    const sol = 'So11111111111111111111111111111111111111112';
    expect(normalizeEvmAddress(sol)).toBe(sol);
  });

  it('passes through undefined and empty string unchanged', () => {
    expect(normalizeEvmAddress(undefined)).toBeUndefined();
    expect(normalizeEvmAddress('')).toBe('');
  });
});

describe('withNormalizedAddresses (non-string keys pass through)', () => {
  it('only touches keys whose value is a string or undefined', () => {
    const input = {
      addr: `0x${'AB'.repeat(20)}`,
      count: 42,
      flag: true,
      nested: { x: 1 },
      nil: null as unknown as string,
      gone: undefined,
    };
    const out = withNormalizedAddresses(input, [
      'addr',
      'count',
      'flag',
      'nested',
      'nil',
      'gone',
    ]);
    expect(out.addr).toBe(`0x${'ab'.repeat(20)}`); // lowercased
    expect(out.count).toBe(42); // number untouched (not string|undefined)
    expect(out.flag).toBe(true); // boolean untouched
    expect(out.nested).toBe(input.nested); // object reference untouched
    expect(out.nil).toBeNull(); // null is neither string nor undefined → untouched
    expect(out.gone).toBeUndefined(); // undefined → normalizeEvmAddress(undefined)
  });

  it('returns a shallow COPY — the input is not mutated', () => {
    const input = { addr: `0x${'AB'.repeat(20)}` };
    const out = withNormalizedAddresses(input, ['addr']);
    expect(out).not.toBe(input);
    expect(input.addr).toBe(`0x${'AB'.repeat(20)}`); // original unchanged
  });

  it('an empty key list is a pure copy (nothing normalized)', () => {
    const input = { addr: `0x${'AB'.repeat(20)}`, other: 1 };
    const out = withNormalizedAddresses(input, []);
    expect(out).toEqual(input);
    expect(out).not.toBe(input);
  });

  it('a key whose string value is NOT a valid EVM address is left as-is', () => {
    const out = withNormalizedAddresses({ addr: 'Not-An-Addr' }, ['addr']);
    expect(out.addr).toBe('Not-An-Addr'); // normalizeEvmAddress passes it through
  });
});
