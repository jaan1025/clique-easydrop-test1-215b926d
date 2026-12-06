import { describe, expect, it } from 'vitest';
import {
  deriveScheduleCode,
  hashScheduleCode,
  scheduleCodeHashBytes,
} from './code';
import type { ScheduleInput } from './types';

const input: ScheduleInput = {
  name: 'Team Vesting',
  cliffValue: 6,
  cliffUnit: 'months',
  durationValue: 24,
  durationUnit: 'months',
  interval: 'monthly',
  startUnlockPercent: 10,
  cliffUnlockPercent: 5,
  useFixedStartTime: false,
  startTime: '',
};

describe('deriveScheduleCode [golden-test]', () => {
  it('reproduces the legacy 6-hex code byte-for-byte', () => {
    expect(deriveScheduleCode(input)).toBe('56c5e9');
  });

  it('changes when the name changes (resumable-create idempotency contract)', () => {
    const renamed = deriveScheduleCode({ ...input, name: 'Team Vesting v2' });
    expect(renamed).not.toBe('56c5e9');
  });

  // The fixed start is normalized to canonical Z-ISO before hashing, so the code
  // is addressed by the INSTANT, not the input spelling. Pins the fixed-start
  // bytes (a change to that normalization re-keys every preset deployed under it).
  it('hashes the canonical-ISO fixed start (instant-addressed)', () => {
    const fixedStart: ScheduleInput = {
      ...input,
      useFixedStartTime: true,
      startTime: '2026-06-22T10:26',
    };
    expect(deriveScheduleCode(fixedStart)).toBe('f1ba60');
  });

  it('a zoneless and a Z-suffixed start for the SAME instant hash identically', () => {
    const base = { ...input, useFixedStartTime: true };
    expect(deriveScheduleCode({ ...base, startTime: '2026-06-22T10:26' })).toBe(
      deriveScheduleCode({ ...base, startTime: '2026-06-22T10:26:00.000Z' }),
    );
  });
});

describe('hashScheduleCode / scheduleCodeHashBytes [golden-test]', () => {
  it('pins the 32-byte keccak (EVM key)', () => {
    expect(hashScheduleCode('abc123')).toBe(
      '0x719accc61a9cc126830e5906f9d672d06eab6f8597287095a2c55a8b775e7016',
    );
  });

  it('pins the Solana seed bytes', () => {
    const bytes = scheduleCodeHashBytes('abc123');
    expect(bytes).toHaveLength(32);
    expect(Array.from(bytes.slice(0, 4))).toEqual([113, 154, 204, 198]);
  });
});
