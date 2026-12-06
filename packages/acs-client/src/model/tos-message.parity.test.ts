import { describe, expect, it } from 'vitest';

import { buildToSMessage, buildTosHash } from './tos-message';

// ─────────────────────────────────────────────────────────────────────────────
// ToS MESSAGE PARITY — `buildToSMessage` ≡ the legacy inline substitution
//
// Legacy (main:packages/tos-signer-base/src/hooks/use-ensure-tos-signed.ts):
//   const message = tosData.template
//     .replace('{address}', formatAddressForTemplate(address))
//     .replace('{TOS_HASH}', tosData.hash)
//
// The refactor extracts this into `@airdrop/acs-client/model` `buildToSMessage`
// (single-homed byte contract). It MUST stay byte-identical: `String.replace`
// with a string pattern replaces only the FIRST occurrence and leaves a missing
// token in place — both quirks are part of the signed-preimage contract.
// ─────────────────────────────────────────────────────────────────────────────

const legacyBuild = (
  template: string,
  formattedAddress: string,
  tosHash: string,
): string =>
  template.replace('{address}', formattedAddress).replace('{TOS_HASH}', tosHash);

describe('buildToSMessage ≡ legacy inline template.replace().replace()', () => {
  const TEMPLATE =
    'I, {address}, accept the Terms of Service. Document hash: {TOS_HASH}.';

  it('EVM lowercased address substitution is byte-identical', () => {
    const address = '0xabc0000000000000000000000000000000000001';
    const tosHash = '0xdeadbeef' as const;
    expect(buildToSMessage(TEMPLATE, { address, tosHash })).toBe(
      legacyBuild(TEMPLATE, address, tosHash),
    );
  });

  it('Solana base58 address substitution is byte-identical', () => {
    const address = 'So11111111111111111111111111111111111111112';
    const tosHash = '0xfeedface' as const;
    expect(buildToSMessage(TEMPLATE, { address, tosHash })).toBe(
      legacyBuild(TEMPLATE, address, tosHash),
    );
  });

  it('replaces only the FIRST {address}, like the legacy single string-replace', () => {
    const tpl = '{address} and again {address}; hash {TOS_HASH}';
    const address = '0xabc';
    const tosHash = '0x01' as const;
    const out = buildToSMessage(tpl, { address, tosHash });
    expect(out).toBe(legacyBuild(tpl, address, tosHash));
    // first slot substituted, second {address} placeholder LEFT IN PLACE
    expect(out).toBe('0xabc and again {address}; hash 0x01');
  });

  it('leaves the template untouched when a token is absent (legacy no-op replace)', () => {
    const tpl = 'No placeholders here at all';
    expect(buildToSMessage(tpl, { address: '0xabc', tosHash: '0x1' })).toBe(
      legacyBuild(tpl, '0xabc', '0x1'),
    );
    expect(buildToSMessage(tpl, { address: '0xabc', tosHash: '0x1' })).toBe(tpl);
  });

  it('substitutes {address} BEFORE {TOS_HASH} (ordering parity)', () => {
    // If an address value itself contained the literal "{TOS_HASH}", the legacy
    // order (address first) would then replace THAT occurrence on the second
    // pass. Pin the exact ordering behavior.
    const tpl = '{address}::{TOS_HASH}';
    const address = 'X{TOS_HASH}Y';
    const tosHash = '0xHASH' as const;
    const out = buildToSMessage(tpl, { address, tosHash });
    expect(out).toBe(legacyBuild(tpl, address, tosHash));
    // address inserted first → its embedded {TOS_HASH} is the first match the
    // second .replace finds, so it gets replaced too.
    expect(out).toBe('X0xHASHY::{TOS_HASH}');
  });
});

describe('buildTosHash (golden, sha256 of raw message)', () => {
  it('is a 0x-prefixed 32-byte lowercase hex digest', async () => {
    const hash = await buildTosHash('terms of service text');
    expect(hash).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('is deterministic for the same input', async () => {
    expect(await buildTosHash('abc')).toBe(await buildTosHash('abc'));
  });

  it('differs for different inputs', async () => {
    expect(await buildTosHash('abc')).not.toBe(await buildTosHash('abd'));
  });

  // Known SHA-256 of the empty string: e3b0c442...b855 (0x-prefixed lowercase).
  it('matches the canonical sha256 of the empty string', async () => {
    expect(await buildTosHash('')).toBe(
      '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });
});
