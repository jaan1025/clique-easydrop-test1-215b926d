import { describe, expect, it } from 'vitest';
import { isBatchRevoked, resolveBatchStatus } from './batch';

// Golden behavior ported from the legacy `acs-client/core/utils/batch/derive.ts`
// `isBatchRevoked`: a batch is revoked iff it is `Approved` AND its live
// `configuration` is the empty string. Pin it so the re-home is byte-exact.

describe('isBatchRevoked', () => {
  it('true only for Approved + empty configuration', () => {
    expect(isBatchRevoked({ status: 'Approved', configuration: '' })).toBe(true);
  });

  it('false for Approved with a non-empty configuration', () => {
    expect(
      isBatchRevoked({ status: 'Approved', configuration: '0xdeadbeef' }),
    ).toBe(false);
  });

  it('false for Pending even with empty configuration', () => {
    expect(isBatchRevoked({ status: 'Pending', configuration: '' })).toBe(
      false,
    );
  });

  it('false for Rejected even with empty configuration', () => {
    expect(isBatchRevoked({ status: 'Rejected', configuration: '' })).toBe(
      false,
    );
  });

  it('false for Approved with an undefined-vs-empty distinction (whitespace not empty)', () => {
    // Only the EXACT empty string counts as revoked — a stale " " or "0x" does
    // not. Guards the revoke signal against a configuration that merely looks
    // cleared.
    expect(isBatchRevoked({ status: 'Approved', configuration: ' ' })).toBe(
      false,
    );
  });

  // Legacy `acs-client/core/utils/batch/derive.ts` `isBatchRevoked` accepted
  // `batch | undefined` and returned `false` for a missing batch. The re-homed
  // kernel optional-chains to match: a batch present in an allocation row but
  // absent from app_conf `root` is `undefined` at runtime (the portal callers
  // `portfolio/list/components/batch-card.tsx` and `detail/use-batch-position.ts`
  // pass `project.extra?.root?.[allocation.batch]`), and must read as un-revoked
  // rather than crash the card/detail.
  it('returns false for an undefined batch (legacy defensive behavior)', () => {
    expect(isBatchRevoked(undefined)).toBe(false);
  });
});

describe('resolveBatchStatus', () => {
  it("returns 'revoked' for an Approved batch with cleared configuration", () => {
    expect(
      resolveBatchStatus({ status: 'Approved', configuration: '' }),
    ).toBe('revoked');
  });

  it('passes through the wire status when not revoked', () => {
    expect(
      resolveBatchStatus({ status: 'Approved', configuration: '0xabc' }),
    ).toBe('Approved');
    expect(
      resolveBatchStatus({ status: 'Pending', configuration: '' }),
    ).toBe('Pending');
    expect(
      resolveBatchStatus({ status: 'Rejected', configuration: '0x1' }),
    ).toBe('Rejected');
  });
});
