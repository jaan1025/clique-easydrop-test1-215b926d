import { describe, expect, it } from 'vitest';
import { deriveHandlerHash } from './handler';

// Golden lock: the distributor claim ledger is keyed by these exact bytes, so the
// preimage must never drift. An address is hashed as packed `address`, a
// non-address string as packed `string`, and the empty case is the `0x` sentinel.
describe('deriveHandlerHash (golden)', () => {
  it('hashes an address via packed address encoding', () => {
    expect(
      deriveHandlerHash('0x1111111111111111111111111111111111111111'),
    ).toMatchInlineSnapshot(
      `"0xe2c07404b8c1df4c46226425cac68c28d27a766bbddce62309f36724839b22c0"`,
    );
  });

  it('hashes a non-address string via packed string encoding', () => {
    expect(deriveHandlerHash('alice.eth')).toMatchInlineSnapshot(
      `"0x08fa227fd019b562e0db08881c53ee5d3c7f10bff4becb46914a9481c62c3034"`,
    );
  });

  it('returns the 0x sentinel for an empty handler', () => {
    expect(deriveHandlerHash()).toBe('0x');
  });
});
