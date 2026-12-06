import { describe, expect, it } from 'vitest';
import type { Allocation } from '@airdrop/acs-client/model';
import { resolveBatchScheduleCode } from './batch';

/**
 * Characterization / parity lock for the frozen-vs-live scheduleCode resolution
 * — the contract that keeps a stream from rendering two different statuses
 * across surfaces (list card / detail header / detail body / console views).
 *
 * The LIVE app_conf `Batch.configuration` wins over the allocation row's frozen
 * upload-time `extra.scheduleCode`. The `??` (NOT `||`) is the load-bearing
 * detail: an empty live config (`""`, the revoke signal) must be PRESERVED and
 * NOT fall back to the stale frozen code; only an absent (`undefined`) root
 * entry falls through to the frozen value. The primitive returns
 * `string | undefined` — the `?? ""` coalesce stays at the callers that need it.
 */

const alloc = (scheduleCode?: string): Pick<Allocation, 'extra'> =>
  ({ extra: scheduleCode === undefined ? {} : { scheduleCode } }) as Pick<
    Allocation,
    'extra'
  >;

describe('resolveBatchScheduleCode', () => {
  it('live Batch.configuration wins over the frozen allocation scheduleCode', () => {
    expect(
      resolveBatchScheduleCode({ configuration: 'live-code' }, alloc('frozen-code')),
    ).toBe('live-code');
  });

  it("empty live configuration ('' = revoked) is PRESERVED, not replaced by the frozen code", () => {
    expect(resolveBatchScheduleCode({ configuration: '' }, alloc('frozen-code'))).toBe(
      '',
    );
  });

  it('falls back to the frozen scheduleCode when the batch root entry is absent (undefined)', () => {
    expect(resolveBatchScheduleCode(undefined, alloc('frozen-code'))).toBe(
      'frozen-code',
    );
    expect(
      resolveBatchScheduleCode({ configuration: undefined }, alloc('frozen-code')),
    ).toBe('frozen-code');
  });

  it('returns undefined when neither a live config nor a frozen code is present', () => {
    expect(resolveBatchScheduleCode(undefined, alloc(undefined))).toBeUndefined();
    expect(
      resolveBatchScheduleCode({ configuration: undefined }, alloc(undefined)),
    ).toBeUndefined();
  });

  it('an empty frozen code is returned as-is when there is no live config', () => {
    expect(resolveBatchScheduleCode(undefined, alloc(''))).toBe('');
  });
});
