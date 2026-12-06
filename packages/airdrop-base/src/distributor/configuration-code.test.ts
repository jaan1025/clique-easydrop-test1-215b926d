import { describe, expect, it } from 'vitest';
import { keccak256, toBytes } from 'viem';
import {
  deriveConfigurationCode,
  hashConfigurationCode,
  type ConfigurationCodeInput,
} from './configuration-code';

// Representative config matrix. Goldens were cross-checked by running the
// ORIGINAL apps/airdrop-console derivation (identical source) against the same
// inputs before the move — `deriveConfigurationCode` had NO prior test, so these
// pin its current byte output for the first time.
const lockFlexible: ConfigurationCodeInput = {
  displayName: '  Team Lock  ', // trailing/leading whitespace must be trimmed
  strategies: [
    {
      hook: 'lockHook',
      proportion: 100,
      lockHookConfig: {
        useFixedStartTime: false,
        startTime: '2026-01-15T00:00:00', // dropped (flexible → "") in canonical form
        cliffValue: 6,
        cliffUnit: 'months',
        durationValue: 24,
        durationUnit: 'months',
        unlockInterval: 'monthly',
        startUnlockPercent: 10,
        cliffUnlockPercent: 5,
      },
    },
  ],
  fallbackIdx: '0',
};

const lockFixed: ConfigurationCodeInput = {
  ...lockFlexible,
  strategies: [
    {
      ...lockFlexible.strategies[0]!,
      hook: 'lockHook',
      lockHookConfig: {
        ...(lockFlexible.strategies[0] as { lockHookConfig: object })
          .lockHookConfig,
        useFixedStartTime: true,
        startTime: '2026-01-15T00:00:00', // retained when fixed
        cliffValue: 6,
        cliffUnit: 'months',
        durationValue: 24,
        durationUnit: 'months',
        unlockInterval: 'monthly',
        startUnlockPercent: 10,
        cliffUnlockPercent: 5,
      },
    },
  ],
};

const transferAndPenalty: ConfigurationCodeInput = {
  displayName: 'Mixed',
  strategies: [
    { hook: 'transferHook', proportion: 40 },
    {
      hook: 'linearPenaltyHook',
      proportion: 60,
      penaltyConfig: {
        beginTime: '2026-01-01T00:00:00',
        endTime: '2026-06-01T00:00:00',
        startPenalty: 50,
        endPenalty: 0,
      },
    },
  ],
  fallbackIdx: '0',
};

const customHook: ConfigurationCodeInput = {
  displayName: 'Custom',
  strategies: [
    {
      hook: 'customHook',
      proportion: 100,
      customAddress: '0xabc0000000000000000000000000000000000def',
    },
  ],
  fallbackIdx: '0',
};

describe('deriveConfigurationCode [golden-test]', () => {
  it('pins the lock (flexible start, trimmed name) code', () => {
    expect(deriveConfigurationCode(lockFlexible)).toBe('5f3ef397');
  });

  it('a fixed start changes the code (flexible normalizes startTime to "")', () => {
    expect(deriveConfigurationCode(lockFixed)).toBe('d0b2a135');
    expect(deriveConfigurationCode(lockFixed)).not.toBe(
      deriveConfigurationCode(lockFlexible),
    );
  });

  it('pins the transfer + penalty code (strategy order participates)', () => {
    expect(deriveConfigurationCode(transferAndPenalty)).toBe('fadd5e7b');
  });

  it('pins the custom-hook code (customAddress participates)', () => {
    expect(deriveConfigurationCode(customHook)).toBe('c78ab544');
  });

  it('the fallback index participates in identity', () => {
    expect(deriveConfigurationCode({ ...lockFlexible, fallbackIdx: '1' })).toBe(
      'aa47adee',
    );
    expect(
      deriveConfigurationCode({ ...lockFlexible, fallbackIdx: '1' }),
    ).not.toBe(deriveConfigurationCode(lockFlexible));
  });

  it('trims the display name (whitespace-only difference → same code)', () => {
    expect(
      deriveConfigurationCode({ ...lockFlexible, displayName: 'Team Lock' }),
    ).toBe(deriveConfigurationCode(lockFlexible));
  });
});

describe('hashConfigurationCode [golden-test]', () => {
  it('is the 32-byte keccak of the configuration code string', () => {
    const code = deriveConfigurationCode(lockFlexible); // 5f3ef397
    expect(hashConfigurationCode(code)).toBe(
      '0x445f707ee863647c352e5d009b27312331265781a12e4af0181df97ffcaaa184',
    );
  });

  it('equals keccak256(toBytes(code)) — the SAME recipe all 3 former call sites used', () => {
    // build-strategy-payloads.configurationKey, the airdrop allocation-stream
    // -evm inline, and (when the input is a scheduleCode) the vesting stream
    // -evm inline all computed keccak256(toBytes(code)) with no preprocessing.
    for (const code of ['5f3ef397', 'abc123', 'deadbeef', '']) {
      expect(hashConfigurationCode(code)).toBe(keccak256(toBytes(code)));
    }
  });
});
