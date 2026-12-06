import { describe, expect, it } from 'vitest';
import type { Chain } from 'viem';
import { getTransactionExplorerLink } from './explorer';

// Characterization tests for the pure block-explorer tx-link builder.
// The builder reads only `chain.blockExplorers.default.url` and string-concats
// `/tx/<hash>` — no validation of the hash or URL shape.

const chainWith = (url: string | undefined): Chain =>
  ({
    id: 1,
    name: 'Test',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: ['https://rpc'] } },
    blockExplorers: url
      ? { default: { name: 'Scan', url } }
      : undefined,
  }) as unknown as Chain;

describe('getTransactionExplorerLink', () => {
  it('builds a /tx/<hash> link from the default explorer url', () => {
    const link = getTransactionExplorerLink(
      '0xabc',
      chainWith('https://etherscan.io'),
    );
    expect(link).toBe('https://etherscan.io/tx/0xabc');
  });

  it('returns empty string when the chain has no block explorers', () => {
    expect(getTransactionExplorerLink('0xabc', chainWith(undefined))).toBe('');
  });

  it('returns empty string when chain is null/undefined (optional-chaining guard)', () => {
    expect(
      getTransactionExplorerLink('0xabc', null as unknown as Chain),
    ).toBe('');
    expect(
      getTransactionExplorerLink('0xabc', undefined as unknown as Chain),
    ).toBe('');
  });

  it('does not normalise a trailing slash on the explorer url (current behavior → double slash)', () => {
    // The builder is a naive concat; a trailing slash yields `//tx/`.
    expect(
      getTransactionExplorerLink('0xabc', chainWith('https://etherscan.io/')),
    ).toBe('https://etherscan.io//tx/0xabc');
  });

  it('passes the hash through verbatim — empty hash still yields a /tx/ link', () => {
    expect(
      getTransactionExplorerLink('', chainWith('https://etherscan.io')),
    ).toBe('https://etherscan.io/tx/');
  });

  it('does not validate the hash — arbitrary strings are concatenated as-is', () => {
    expect(
      getTransactionExplorerLink('not-a-hash', chainWith('https://x.io')),
    ).toBe('https://x.io/tx/not-a-hash');
  });

  it('returns empty string when blockExplorers exists but default.url is empty', () => {
    expect(getTransactionExplorerLink('0xabc', chainWith(''))).toBe('');
  });
});
