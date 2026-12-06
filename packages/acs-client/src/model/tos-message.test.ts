import { describe, expect, it } from 'vitest';

import { buildToSMessage, buildTosHash } from './tos-message';
import { sha256Hex } from '@airdrop/shared/utils';

// GOLDEN-LOCK: ToS message substitution mirrors ACS `Extra::tos_message`
// (template.replace('{address}', …).replace('{TOS_HASH}', …)). The builder
// receives an ALREADY-chain-formatted address — EVM lowercased, Solana base58
// verbatim — the format decision lives at the chain ToS leaf, not here.

const TEMPLATE =
  'I accept the terms for {address}. Hash: {TOS_HASH}. Welcome.';

describe('buildTosHash (golden)', () => {
  it('is sha256 of the raw message', async () => {
    const msg = 'terms text';
    expect(await buildTosHash(msg)).toBe(await sha256Hex(msg));
  });
});

describe('buildToSMessage (golden)', () => {
  it('substitutes an already-lowercased EVM address verbatim', () => {
    const address = '0xabc0000000000000000000000000000000000001';
    const tosHash = '0xdeadbeef' as const;
    expect(buildToSMessage(TEMPLATE, { address, tosHash })).toBe(
      'I accept the terms for 0xabc0000000000000000000000000000000000001. Hash: 0xdeadbeef. Welcome.',
    );
  });

  it('substitutes a Solana base58 address byte-for-byte (no lowercasing)', () => {
    const address = 'So11111111111111111111111111111111111111112';
    const tosHash = '0xfeed' as const;
    expect(buildToSMessage(TEMPLATE, { address, tosHash })).toBe(
      'I accept the terms for So11111111111111111111111111111111111111112. Hash: 0xfeed. Welcome.',
    );
  });

  it('never sniffs chain — mixed-case input is passed through unchanged', () => {
    // The builder does NOT format the address; if a caller hands it mixed case,
    // it stays mixed case (the leaf is responsible for formatting upstream).
    const address = '0xABCdef0000000000000000000000000000000099';
    const tosHash = '0x01' as const;
    expect(buildToSMessage('{address}|{TOS_HASH}', { address, tosHash })).toBe(
      '0xABCdef0000000000000000000000000000000099|0x01',
    );
  });
});
