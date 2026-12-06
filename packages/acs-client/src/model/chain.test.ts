import { describe, expect, it } from 'vitest';

import { isEvmChainId, isSolanaChainId, resolveChainKind } from './chain';

describe('chain classification', () => {
  it('classifies EVM numeric ids', () => {
    expect(resolveChainKind('1')).toBe('evm');
    expect(resolveChainKind('11155111')).toBe('evm');
    expect(isEvmChainId('137')).toBe(true);
  });

  it('classifies Solana sol: ids (case-insensitive)', () => {
    expect(resolveChainKind('sol:mainnet')).toBe('solana');
    expect(resolveChainKind('SOL:devnet')).toBe('solana');
    expect(isSolanaChainId('sol:mainnet')).toBe(true);
  });

  it('returns undefined for missing or unrecognised', () => {
    expect(resolveChainKind(undefined)).toBeUndefined();
    expect(resolveChainKind('')).toBeUndefined();
    expect(resolveChainKind('not-a-chain')).toBeUndefined();
  });

  it('Solana takes precedence over numeric parse', () => {
    expect(isEvmChainId('sol:mainnet')).toBe(false);
    expect(isSolanaChainId('1')).toBe(false);
  });
});
