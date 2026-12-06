import { describe, expect, it } from 'vitest';

import { isEvmChainId, isSolanaChainId, resolveChainKind } from './chain';

/**
 * EDGE-CASE characterization for the single chain-classification point.
 * The happy paths live in `chain.test.ts`; this file pins the strict-grammar
 * boundaries, because these decide dispatch for the whole monorepo.
 *
 * `isSolanaChainId` requires the `sol:<cluster>` grammar; `isEvmChainId`
 * requires a strict decimal integer (the EIP-155 serialization). Hex / exponent
 * / binary / signed / float / whitespace forms and the bare ChainKind value
 * "solana" are all correctly rejected.
 */
describe('isSolanaChainId (sol: grammar, case-insensitive)', () => {
  it('only the "sol:" prefix matches — not bare "sol"/"solana"', () => {
    expect(isSolanaChainId('sol:mainnet')).toBe(true);
    expect(isSolanaChainId('sol:devnet')).toBe(true);
    expect(isSolanaChainId('sol:localnet')).toBe(true);
    expect(isSolanaChainId('sol:testnet')).toBe(true);
    expect(isSolanaChainId('sol:mainnet-beta')).toBe(true);
    expect(isSolanaChainId('Sol:x')).toBe(true); // case-insensitive
    // Bare "sol"/"solana"/"sol-foo" are NOT the chainId grammar (only ever the
    // ChainKind value), so they must not classify as a Solana chainId.
    expect(isSolanaChainId('sol')).toBe(false);
    expect(isSolanaChainId('solana')).toBe(false);
    expect(isSolanaChainId('SOLANA')).toBe(false);
  });

  it('is false for non-sol prefixes and the nil cases', () => {
    expect(isSolanaChainId('1')).toBe(false);
    expect(isSolanaChainId('xsol')).toBe(false); // sol not at start
    expect(isSolanaChainId('')).toBe(false);
    expect(isSolanaChainId(undefined)).toBe(false);
  });
});

describe('isEvmChainId (strict decimal integer, not Solana)', () => {
  it('accepts the canonical decimal ids', () => {
    expect(isEvmChainId('1')).toBe(true);
    expect(isEvmChainId('8453')).toBe(true);
    expect(isEvmChainId('11155111')).toBe(true);
    expect(isEvmChainId('0')).toBe(true); // zero is a decimal integer
  });

  it('rejects non-decimal coercible forms (hex/exp/binary/signed/float/ws)', () => {
    // `Number()` would coerce all of these, but none is a valid EIP-155 id, so
    // the strict /^\d+$/ check rejects them.
    expect(isEvmChainId('0x10')).toBe(false); // hex
    expect(isEvmChainId('1e3')).toBe(false); // exponent
    expect(isEvmChainId('0b101')).toBe(false); // binary
    expect(isEvmChainId('  5  ')).toBe(false); // surrounding whitespace
    expect(isEvmChainId('-1')).toBe(false); // signed
    expect(isEvmChainId('1.5')).toBe(false); // float
    expect(isEvmChainId(' ')).toBe(false); // whitespace-only
  });

  it('rejects the truly non-numeric / nil cases', () => {
    expect(isEvmChainId('')).toBe(false); // falsy guard short-circuits
    expect(isEvmChainId(undefined)).toBe(false);
    expect(isEvmChainId('NaN')).toBe(false);
    expect(isEvmChainId('Infinity')).toBe(false);
    expect(isEvmChainId('1n')).toBe(false); // bigint literal string
    expect(isEvmChainId('not-a-chain')).toBe(false);
  });

  it('Solana prefix always loses the EVM arm', () => {
    expect(isEvmChainId('sol:mainnet')).toBe(false);
    expect(isEvmChainId('sol')).toBe(false); // not sol: grammar, not decimal
  });
});

describe('resolveChainKind (Solana checked before EVM)', () => {
  it('maps each family by its strict grammar', () => {
    expect(resolveChainKind('1')).toBe('evm');
    expect(resolveChainKind('8453')).toBe('evm');
    expect(resolveChainKind('0')).toBe('evm');
    expect(resolveChainKind('sol:mainnet')).toBe('solana');
    expect(resolveChainKind('sol:devnet')).toBe('solana');
    expect(resolveChainKind('sol:localnet')).toBe('solana');
    expect(resolveChainKind('sol:testnet')).toBe('solana');
    expect(resolveChainKind('sol:mainnet-beta')).toBe('solana');
  });

  it('returns undefined for non-grammar inputs', () => {
    expect(resolveChainKind(undefined)).toBeUndefined();
    expect(resolveChainKind('')).toBeUndefined();
    expect(resolveChainKind('solana')).toBeUndefined(); // bare ChainKind, not a chainId
    expect(resolveChainKind('0x10')).toBeUndefined();
    expect(resolveChainKind('1e3')).toBeUndefined();
    expect(resolveChainKind('NaN')).toBeUndefined();
    expect(resolveChainKind('Infinity')).toBeUndefined();
    expect(resolveChainKind('garbage')).toBeUndefined();
  });
});
