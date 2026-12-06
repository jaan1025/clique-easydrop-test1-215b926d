import { describe, expect, it } from 'vitest';
import { deriveSchedule } from './derive';
import type { ScheduleInput } from './types';

const input: ScheduleInput = {
  name: 'Team Vesting',
  displayName: 'Team',
  cliffValue: 6,
  cliffUnit: 'months',
  durationValue: 24,
  durationUnit: 'months',
  interval: 'monthly',
  startUnlockPercent: 10,
  cliffUnlockPercent: 5,
  useFixedStartTime: true,
  startTime: '2026-01-01T00:00:00.000Z',
};

describe('deriveSchedule', () => {
  it('derives a chain-agnostic schedule with the matching code + encoded pieceDuration', () => {
    const schedule = deriveSchedule(input);
    expect(schedule.code).toBe(deriveSchedule(input).code);
    expect(schedule.displayName).toBe('Team');
    expect(schedule.interval).toBe('monthly');
    expect(schedule.pieceDuration).toBe((1n << 64n) | 1n);
    expect(schedule.isFixedStart).toBe(true);
    expect(schedule.startTimeUnix).toBe(BigInt(Date.UTC(2026, 0, 1) / 1000));
    // 6 calendar months from Jan 1 2026 (UTC).
    expect(schedule.cliffSeconds).toBe(15_638_400n);
    expect(schedule.startUnlockPercent).toBe(10);
  });

  it('interprets a ZONELESS fixed start as UTC, not the runner local zone', () => {
    // A datetime-local string ("2026-06-22T10:26") carries no zone. We pin it to
    // UTC so the previewed start, the on-chain build, and the UTC display all
    // agree (and equal what a non-UTC author typed). `Date.parse` would read it
    // in the runner's local zone — this assertion would then shift by the offset.
    const schedule = deriveSchedule({ ...input, startTime: '2026-06-22T10:26' });
    expect(schedule.startTimeUnix).toBe(
      BigInt(Date.UTC(2026, 5, 22, 10, 26) / 1000),
    );
  });

  it('falls back to name when displayName is absent', () => {
    const { displayName } = deriveSchedule({ ...input, displayName: undefined });
    expect(displayName).toBe('Team Vesting');
  });

  // The live create-form preview feeds raw form values straight into the seam,
  // and an empty NumberField yields NaN (it never coerces to 0). The seam must
  // absorb that degenerate input as 0 rather than throwing from BigInt() — same
  // contract as the bad-startTime fallback.
  it('treats non-finite numeric fields as 0 (cleared inputs)', () => {
    // Calendar interval — would otherwise build an Invalid Date.
    const calendar = deriveSchedule({
      ...input,
      cliffValue: Number.NaN,
      cliffUnlockPercent: Number.NaN,
    });
    expect(calendar.cliffSeconds).toBe(0n);
    expect(calendar.cliffUnlockPercent).toBe(0);

    // Non-calendar interval — would otherwise hit BigInt(NaN) in unitToSeconds.
    const linear = deriveSchedule({
      ...input,
      interval: 'daily',
      cliffUnit: 'days',
      durationUnit: 'days',
      cliffValue: Number.NaN,
      durationValue: Number.NaN,
      startUnlockPercent: Number.NaN,
    });
    expect(linear.cliffSeconds).toBe(0n);
    expect(linear.vestingSeconds).toBe(0n);
    expect(linear.startUnlockPercent).toBe(0);
  });
});
