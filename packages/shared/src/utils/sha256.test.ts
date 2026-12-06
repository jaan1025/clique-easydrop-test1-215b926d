import { describe, expect, it } from 'vitest';

import { sha256Hex } from './sha256';

// GOLDEN-LOCK: NIST SHA-256 vectors; also pinned against current core output.
describe('sha256Hex (golden)', () => {
  it('hashes the empty string', async () => {
    expect(await sha256Hex('')).toBe(
      '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('hashes "abc"', async () => {
    expect(await sha256Hex('abc')).toBe(
      '0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
