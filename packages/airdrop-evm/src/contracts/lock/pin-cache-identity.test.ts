import { describe, expect, it } from 'vitest';
import type { Address } from 'viem';
import { getStreamIdentifier } from './functions';
import type { Stream } from './functions';

/**
 * PIN (characterization) for the `getStreamIdentifier` cache-identity refactor (F7).
 * The value asserted here is OBSERVABLE react-query cache identity: it MUST stay
 * byte-identical across the refactor, or in-flight caches bust on deploy.
 * (The former F1 lock-hook-claim mutationKey pins were dropped with the deleted
 * claim FLOW factories — claim now lives in the app-layer facades, and the modal
 * invalidates by query-key namespace, not by a claim mutationKey.)
 */

describe('F7 — getStreamIdentifier emits each Stream field exactly once, in struct order', () => {
  const stream: Stream = {
    recipient: '0xRecipient' as Address,
    revokeAuthority: '0xAuthority' as Address,
    token: '0xToken' as Address,
    amount: 1000n,
    claimedAmount: 250n,
    startTime: 10n,
    cliffTime: 20n,
    endTime: 30n,
    startUnlockPercentage: 5n,
    cliffUnlockPercentage: 15n,
    pieceDuration: 7n,
  };

  it('concatenates all 11 fields once each (revokeAuthority included, amount not duplicated)', () => {
    expect(getStreamIdentifier(stream)).toBe(
      '0xRecipient-0xAuthority-0xToken-1000-250-10-20-30-5-15-7',
    );
  });
});
