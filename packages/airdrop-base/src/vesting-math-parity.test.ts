import { describe, expect, it } from 'vitest';

// Package-level cross-family parity suite: pulls from the family doors via
// their barrels, exercising the doors as it pins the math. Lives at the src
// root because it spans the scale substrate and the schedule-code / claimable
// twins rather than belonging to a single leaf.
import {
  toWadPercent,
  percentFromWad,
  percentFromBps,
  wadFor,
  WAD_EVM,
  WAD_SOL,
  BPS,
} from './scale';

import {
  deriveSchedule,
  deriveScheduleCode,
  hashScheduleCode,
  scheduleCodeHashBytes,
  toScheduleCodeProjection,
  encodePieceDuration,
  pieceDurationToInterval,
} from './schedule';
import type { ScheduleInput, UnlockInterval } from './schedule';
import {
  calculateClaimableAmount,
  decodePieceDuration,
  pieceDurationFromSolanaBytes,
} from './stream';
import type { StreamTerms } from './stream';
import {
  normalizeEvmStreamPreset,
  normalizeSolanaStreamPreset,
  streamTermsFromEvmPreset,
  streamTermsFromSolanaPreset,
} from './distributor';

/**
 * BEHAVIOR-PARITY suite for the vesting/schedule-math flow (airdrop-base kernel).
 *
 * Pins the stable contract of the math cores — schedule-code keccak, pieceDuration
 * codec, WAD/BPS scaling, the EVM raw-seconds vs Solana calendar vested-portion
 * twins, and preset normalization — which must stay byte-for-byte identical across
 * refactors.
 *
 * Two behaviors are intentional and characterized below as the contract (not
 * regressions):
 *   - `percentFromWad` THROWS instead of a silent-0 fallback.
 *   - `pieceDurationToInterval` returns a tagged `{ ok }` result instead of a
 *     `console.warn` + silent `'continuous'` fallback; the "continuous" display
 *     behavior is preserved at the call sites (apps' preset decoders).
 *
 * Golden codes (`81fe58`, `68bffd`, `56c5e9`) pin the `deriveScheduleCode` byte
 * recipe (`parts.join('-')` keccak, 6 trailing hex). A fixed `startTime` is
 * normalized to canonical Z-ISO before hashing (instant-addressed, not spelling-
 * addressed) — see `toScheduleCodeProjection`.
 */

// ---------------------------------------------------------------------------
// schedule-code keccak — idempotency-key bytes (must stay byte-identical)
// ---------------------------------------------------------------------------

describe('deriveScheduleCode — legacy byte parity [golden]', () => {
  // Legacy recipe: keccak256(toBytes([name, cliffValue, cliffUnit, durationValue,
  //   durationUnit, unlockInterval, "true"(useCalendarMonth),
  //   useFixedStartTime, startTime, startUnlockPct, cliffUnlockPct, "0"].join('-')))
  // .slice(-6). Codes recomputed from that exact recipe on `main`.

  it('fixed-start weekly, day units, 0/0 percents → 81fe58', () => {
    const input: ScheduleInput = {
      name: 'Seed Round',
      cliffValue: 12,
      cliffUnit: 'days',
      durationValue: 90,
      durationUnit: 'days',
      interval: 'weekly',
      startUnlockPercent: 0,
      cliffUnlockPercent: 0,
      useFixedStartTime: true,
      startTime: '2026-03-15T00:00:00',
    };
    expect(deriveScheduleCode(input)).toBe('81fe58');
  });

  it('flexible monthly, 25% TGE, no cliff → 68bffd', () => {
    const input: ScheduleInput = {
      name: 'Advisors',
      cliffValue: 0,
      cliffUnit: 'days',
      durationValue: 12,
      durationUnit: 'months',
      interval: 'monthly',
      startUnlockPercent: 25,
      cliffUnlockPercent: 0,
      useFixedStartTime: false,
      startTime: '',
    };
    expect(deriveScheduleCode(input)).toBe('68bffd');
  });

  it('canonical Team Vesting (6mo cliff / 24mo monthly) → 56c5e9', () => {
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
    expect(deriveScheduleCode(input)).toBe('56c5e9');
  });

  it('startTime null is projected to "" (flexible) — same bytes as ""', () => {
    const base: ScheduleInput = {
      name: 'X',
      cliffValue: 1,
      cliffUnit: 'days',
      durationValue: 2,
      durationUnit: 'days',
      interval: 'daily',
      startUnlockPercent: 0,
      cliffUnlockPercent: 0,
      useFixedStartTime: false,
      startTime: null,
    };
    expect(deriveScheduleCode(base)).toBe(
      deriveScheduleCode({ ...base, startTime: '' }),
    );
  });

  it('name participates in the hash (resumable-create idempotency contract)', () => {
    const input: ScheduleInput = {
      name: 'A',
      cliffValue: 0,
      cliffUnit: 'days',
      durationValue: 1,
      durationUnit: 'days',
      interval: 'continuous',
      startUnlockPercent: 0,
      cliffUnlockPercent: 0,
      useFixedStartTime: false,
      startTime: '',
    };
    expect(deriveScheduleCode(input)).not.toBe(
      deriveScheduleCode({ ...input, name: 'B' }),
    );
  });

  it('toScheduleCodeProjection maps form fields → string-percent wire shape', () => {
    const input: ScheduleInput = {
      name: 'Proj',
      cliffValue: 3,
      cliffUnit: 'quarters',
      durationValue: 2,
      durationUnit: 'years',
      interval: 'quarterly',
      startUnlockPercent: 7,
      cliffUnlockPercent: 3,
      useFixedStartTime: true,
      startTime: '2026-01-02T03:04:05',
    };
    expect(toScheduleCodeProjection(input)).toEqual({
      name: 'Proj',
      cliffValue: 3,
      cliffUnit: 'quarters',
      durationValue: 2,
      durationUnit: 'years',
      unlockInterval: 'quarterly',
      useFixedStartTime: true,
      // Normalized to canonical Z-ISO (instant-addressed) before hashing.
      startTime: '2026-01-02T03:04:05.000Z',
      startUnlockPercentage: '7',
      cliffUnlockPercentage: '3',
    });
  });
});

describe('hashScheduleCode / scheduleCodeHashBytes — on-chain key bytes [golden]', () => {
  it('pins the 32-byte keccak EVM preset key', () => {
    expect(hashScheduleCode('abc123')).toBe(
      '0x719accc61a9cc126830e5906f9d672d06eab6f8597287095a2c55a8b775e7016',
    );
  });

  it('Solana seed bytes are the same hash as a 32-byte array', () => {
    const bytes = scheduleCodeHashBytes('abc123');
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes).toHaveLength(32);
    // First 4 bytes of 0x719accc6...
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x71, 0x9a, 0xcc, 0xc6]);
    // Round-trips against the hex hash.
    const hex = hashScheduleCode('abc123');
    for (let i = 0; i < 32; i++) {
      expect(bytes[i]).toBe(parseInt(hex.slice(2 + i * 2, 4 + i * 2), 16));
    }
  });
});

// ---------------------------------------------------------------------------
// pieceDuration codec — encode / decode / fromSolanaBytes (one home, byte-exact)
// ---------------------------------------------------------------------------

const ENCODED: Record<UnlockInterval, bigint> = {
  continuous: 0n,
  daily: 86_400n,
  weekly: 604_800n,
  monthly: (1n << 64n) | 1n,
  quarterly: (1n << 64n) | 3n,
  yearly: (1n << 64n) | 12n,
};

describe('pieceDuration codec — legacy 256-bit layout [golden]', () => {
  it('encodes every canonical interval to the legacy value', () => {
    for (const k of Object.keys(ENCODED) as UnlockInterval[]) {
      expect(encodePieceDuration(k)).toBe(ENCODED[k]);
    }
  });

  it('decode splits byte-23 mode + low-64 interval', () => {
    expect(decodePieceDuration(0n)).toEqual({ mode: 0n, interval: 0n });
    expect(decodePieceDuration(604_800n)).toEqual({
      mode: 0n,
      interval: 604_800n,
    });
    expect(decodePieceDuration(ENCODED.quarterly)).toEqual({
      mode: 1n,
      interval: 3n,
    });
  });

  it('encode→decode→toInterval round-trips every canonical interval', () => {
    for (const k of Object.keys(ENCODED) as UnlockInterval[]) {
      const res = pieceDurationToInterval(encodePieceDuration(k));
      expect(res).toEqual({ ok: true, interval: k });
    }
  });

  it('decodes a multi-byte mode-0 weekly from 32 BE bytes (0x093A80)', () => {
    const b = new Array(32).fill(0);
    // 604800 = 0x093A80
    b[29] = 0x09;
    b[30] = 0x3a;
    b[31] = 0x80;
    expect(pieceDurationFromSolanaBytes(b)).toBe(604_800n);
  });

  it('decodes a mode-1 quarterly from 32 BE bytes (byte23=1, byte31=3)', () => {
    const b = new Array(32).fill(0);
    b[23] = 1;
    b[31] = 3;
    expect(pieceDurationFromSolanaBytes(b)).toBe(ENCODED.quarterly);
  });

  it('Uint8Array and number[] decode identically', () => {
    const arr = new Array(32).fill(0);
    arr[23] = 1;
    arr[31] = 12;
    expect(pieceDurationFromSolanaBytes(Uint8Array.from(arr))).toBe(
      pieceDurationFromSolanaBytes(arr),
    );
    expect(pieceDurationFromSolanaBytes(arr)).toBe(ENCODED.yearly);
  });

  it('short arrays default missing bytes to 0 (?? 0 guard)', () => {
    expect(pieceDurationFromSolanaBytes([])).toBe(0n);
  });

  // INTENDED (L1): legacy console.warn + silent "continuous" fallback replaced by
  // a tagged result. The "continuous" display outcome is preserved at the call
  // sites (apps' preset decoders do `decoded.ok ? decoded.interval : "continuous"`).
  it('returns { ok:false, raw } for unrecognized values (no console fallback)', () => {
    const weirdMode0 = 12_345n;
    const weirdMode1 = (1n << 64n) | 7n;
    expect(pieceDurationToInterval(weirdMode0)).toEqual({
      ok: false,
      raw: weirdMode0,
    });
    expect(pieceDurationToInterval(weirdMode1)).toEqual({
      ok: false,
      raw: weirdMode1,
    });
  });
});

// ---------------------------------------------------------------------------
// scale — WAD / BPS / percent converters (the ONE scale table)
// ---------------------------------------------------------------------------

describe('scale converters — legacy parity [golden]', () => {
  it('pins the WAD/BPS constants', () => {
    expect(WAD_EVM).toBe(1_000_000_000_000_000_000n);
    expect(WAD_SOL).toBe(1_000_000_000n);
    expect(BPS).toBe(10_000n);
  });

  it('wad is derived FROM chainKind (never sniffed back)', () => {
    expect(wadFor('evm')).toBe(WAD_EVM);
    expect(wadFor('solana')).toBe(WAD_SOL);
  });

  it('toWadPercent matches legacy EVM 1e18 / Solana 1e4 output', () => {
    expect(toWadPercent(10, 'evm')).toBe('100000000000000000');
    expect(toWadPercent(2.5, 'evm')).toBe('25000000000000000');
    expect(toWadPercent(100, 'evm')).toBe('1000000000000000000');
    expect(toWadPercent(10, 'solana')).toBe('1000');
    expect(toWadPercent(0.01, 'solana')).toBe('1');
    expect(toWadPercent(100, 'solana')).toBe('10000');
  });

  it('percentFromWad inverts toWadPercent (2dp round)', () => {
    expect(percentFromWad('100000000000000000', 'evm')).toBe(10);
    expect(percentFromWad(25_000_000_000_000_000n, 'evm')).toBe(2.5);
    expect(percentFromWad('1000', 'solana')).toBe(10);
    expect(percentFromWad('1', 'solana')).toBe(0.01);
  });

  it('percentFromBps: bps-x100 → percent (bps/100, 2dp)', () => {
    expect(percentFromBps(1000)).toBe(10);
    expect(percentFromBps(10000)).toBe(100);
    expect(percentFromBps(50)).toBe(0.5);
    expect(percentFromBps(1)).toBe(0.01);
  });

  // INTENDED (L4): legacy returned 0 for missing/unparseable input; the kernel
  // now throws so a caller wanting a default must supply it explicitly.
  it('percentFromWad THROWS on missing input (legacy returned 0 — L4)', () => {
    expect(() => percentFromWad(undefined, 'evm')).toThrow();
  });
});

// REGRESSION-GUARD (documents the legacy silent-0; intentionally skipped — the
// new kernel deliberately throws instead, so this asserts the OLD behavior only
// to keep the deviation visible. Not a regression — recorded as intended in L4).
describe('percentFromWad legacy silent-0 fallback', () => {
  // eslint-disable-next-line vitest/no-disabled-tests
  it.skip('// INTENDED-DEVIATION (L4): legacy returned 0 for undefined input', () => {
    expect(percentFromWad(undefined as never, 'evm')).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// deriveSchedule — form input → canonical Schedule (calendar anchoring)
// ---------------------------------------------------------------------------

describe('deriveSchedule — calendar anchoring + projection', () => {
  const fixed: ScheduleInput = {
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

  it('fixed start: cliffSeconds = 6 real calendar months from Jan 1 2026 UTC', () => {
    const s = deriveSchedule(fixed);
    // Jan1→Jul1 2026 = 31+28+31+30+31+30 = 181 days = 15_638_400 s.
    expect(s.cliffSeconds).toBe(15_638_400n);
    expect(s.startTimeUnix).toBe(BigInt(Date.UTC(2026, 0, 1) / 1000));
    expect(s.isFixedStart).toBe(true);
    expect(s.pieceDuration).toBe(ENCODED.monthly);
    expect(s.code).toBe(deriveScheduleCode(fixed));
  });

  it('vesting span is anchored AT the cliff end (not the start)', () => {
    const s = deriveSchedule(fixed);
    // 24 calendar months from Jul1 2026 = Jul1 2026 → Jul1 2028.
    const cliffEnd = BigInt(Date.UTC(2026, 0, 1) / 1000) + s.cliffSeconds;
    const expectedEnd = BigInt(Date.UTC(2028, 6, 1) / 1000);
    expect(cliffEnd + s.vestingSeconds).toBe(expectedEnd);
  });

  it('displayName falls back to name when absent', () => {
    expect(deriveSchedule({ ...fixed, displayName: undefined }).displayName).toBe(
      'Team Vesting',
    );
  });

  it('flexible start → startTimeUnix null, isFixedStart false', () => {
    const s = deriveSchedule({
      ...fixed,
      useFixedStartTime: false,
      startTime: null,
    });
    expect(s.startTimeUnix).toBeNull();
    expect(s.isFixedStart).toBe(false);
  });

  it('linear (day) units: seconds are exact, reference-independent', () => {
    const s = deriveSchedule({
      ...fixed,
      cliffUnit: 'days',
      cliffValue: 30,
      durationUnit: 'days',
      durationValue: 90,
      interval: 'daily',
    });
    expect(s.cliffSeconds).toBe(30n * 86_400n);
    expect(s.vestingSeconds).toBe(90n * 86_400n);
    expect(s.pieceDuration).toBe(86_400n);
  });

  it('invalid fixed startTime string → treated as flexible (null anchor)', () => {
    const s = deriveSchedule({ ...fixed, startTime: 'not-a-date' });
    expect(s.startTimeUnix).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// EVM raw-seconds vs Solana calendar — the sanctioned dual-format twin
// ---------------------------------------------------------------------------

describe('claimable twin — EVM raw-seconds vs Solana calendar [golden]', () => {
  const evmLinear: StreamTerms = {
    chainKind: 'evm',
    startTime: 1000n,
    cliffTime: 2000n,
    endTime: 5000n,
    amount: 1_000_000_000n,
    startUnlockPercentage: WAD_EVM / 10n, // 10%
    cliffUnlockPercentage: WAD_EVM / 20n, // 5%
    pieceDuration: 0n,
  };

  it('phase branch: before_start / cliff / vesting / complete', () => {
    expect(calculateClaimableAmount(evmLinear, 500n).phase).toBe(
      'before_start',
    );
    expect(calculateClaimableAmount(evmLinear, 1500n).phase).toBe('cliff');
    expect(calculateClaimableAmount(evmLinear, 3500n).phase).toBe(
      'vesting',
    );
    expect(calculateClaimableAmount(evmLinear, 5000n).phase).toBe(
      'complete',
    );
  });

  it('cliff phase exposes only the TGE (start) unlock', () => {
    expect(calculateClaimableAmount(evmLinear, 1500n)).toEqual({
      totalUnlocked: 100_000_000n,
      claimable: 100_000_000n,
      phase: 'cliff',
    });
  });

  it('EVM linear mid-vesting: start+cliff+pro-rata pool', () => {
    // 10%+5% = 150M base; pool 850M; elapsed 1500/3000 → 425M. total 575M.
    expect(calculateClaimableAmount(evmLinear, 3500n)).toEqual({
      totalUnlocked: 575_000_000n,
      claimable: 575_000_000n,
      phase: 'vesting',
    });
  });

  it('EVM piecewise: totalPieces rounds UP, step-snap precedes multiply', () => {
    const pw = { ...evmLinear, pieceDuration: 1000n };
    // vestingDuration 3000 % 1000 == 0 → totalPieces 3. at t=3500 elapsed=1500
    // pieces=1 → pool*1/3 = 283_333_333; +150M = 433_333_333.
    expect(calculateClaimableAmount(pw, 3500n).totalUnlocked).toBe(
      433_333_333n,
    );
    // just before 2nd step boundary: elapsed 999 → pieces 0 → only base 150M.
    expect(calculateClaimableAmount(pw, 2999n).totalUnlocked).toBe(
      150_000_000n,
    );
  });

  it('EVM rounds totalPieces UP when vestingDuration % pieceDuration != 0', () => {
    // vestingDuration 3000, pieceDuration 700 → 3000/700=4 rem → totalPieces 5.
    const pw = { ...evmLinear, pieceDuration: 700n };
    // at end-ish t=4900 elapsed=2900 pieces=4 → pool*4/5 = 680M; +150M = 830M.
    expect(calculateClaimableAmount(pw, 4900n).totalUnlocked).toBe(
      830_000_000n,
    );
  });

  it('nets prior claims, floored at 0', () => {
    expect(
      calculateClaimableAmount(evmLinear, 3500n, 600_000_000n).claimable,
    ).toBe(0n);
    expect(
      calculateClaimableAmount(evmLinear, 3500n, 100_000_000n).claimable,
    ).toBe(475_000_000n);
  });

  it('THE divergence: a calendar (mode-1) pieceDuration on EVM yields 0 until end', () => {
    // EVM has NO calendar logic — pieceDuration is a raw-second divisor, so the
    // huge encoded mode-1 value makes pieces=0 across the whole [cliff,end) span.
    const evmCal: StreamTerms = {
      chainKind: 'evm',
      startTime: 0n,
      cliffTime: 0n,
      endTime: 5000n,
      amount: 1_000_000_000n,
      startUnlockPercentage: 0n,
      cliffUnlockPercentage: 0n,
      pieceDuration: ENCODED.monthly,
    };
    expect(calculateClaimableAmount(evmCal, 2500n)).toEqual({
      totalUnlocked: 0n,
      claimable: 0n,
      phase: 'vesting',
    });
    // ...but at end it completes to the full amount.
    expect(calculateClaimableAmount(evmCal, 5000n).totalUnlocked).toBe(
      1_000_000_000n,
    );
  });

  const solBase: StreamTerms = {
    chainKind: 'solana',
    startTime: 1000n,
    cliffTime: 2000n,
    endTime: 5000n,
    amount: 1_000_000_000n,
    startUnlockPercentage: WAD_SOL / 10n,
    cliffUnlockPercentage: WAD_SOL / 20n,
    pieceDuration: 0n,
  };

  it('Solana mode-0 interval 0 → linear (matches EVM linear shape)', () => {
    expect(calculateClaimableAmount(solBase, 3500n).totalUnlocked).toBe(
      575_000_000n,
    );
  });

  it('Solana mode-0 interval 600 → per-step snap', () => {
    const step = { ...solBase, pieceDuration: 600n };
    // vestingDuration 3000, interval 600 → totalPieces 5. elapsed 1500 → pieces 2.
    // pool 850M * 2/5 = 340M; +150M base = 490M.
    expect(calculateClaimableAmount(step, 3500n).totalUnlocked).toBe(
      490_000_000n,
    );
  });

  it('Solana mode-1 walks UTC calendar months (diffMonths), unlike EVM', () => {
    const cliff = BigInt(Date.UTC(2026, 2, 1) / 1000); // Mar 1
    const end = BigInt(Date.UTC(2026, 8, 1) / 1000); // Sep 1 (6 months)
    const now = BigInt(Date.UTC(2026, 5, 1) / 1000); // Jun 1 (3 months elapsed)
    const cal: StreamTerms = {
      ...solBase,
      startTime: BigInt(Date.UTC(2026, 0, 1) / 1000),
      cliffTime: cliff,
      endTime: end,
      pieceDuration: ENCODED.monthly,
    };
    // 3/6 months of the 850M pool = 425M; +150M base = 575M.
    expect(calculateClaimableAmount(cal, now).totalUnlocked).toBe(
      575_000_000n,
    );
  });

  it('Solana mode-1 with totalMonths 0 → no vested portion (guard)', () => {
    const sameMonth = BigInt(Date.UTC(2026, 2, 1) / 1000);
    const cal: StreamTerms = {
      ...solBase,
      startTime: sameMonth - 10n,
      cliffTime: sameMonth,
      endTime: sameMonth + 10n, // same calendar month → diffMonths 0
      pieceDuration: ENCODED.monthly,
    };
    // mid-span, but totalMonths==0 → vestedPortion 0; only base 150M unlocked.
    expect(
      calculateClaimableAmount(cal, sameMonth + 5n).totalUnlocked,
    ).toBe(150_000_000n);
  });
});

// ---------------------------------------------------------------------------
// preset → stream-data builders (the pre-claim feed)
// ---------------------------------------------------------------------------

describe('streamTermsFromEvmPreset [golden]', () => {
  it('fixed start uses preset.startTime; derives cliff/end; carries evm kind', () => {
    expect(
      streamTermsFromEvmPreset(
        {
          startTime: 1000n,
          cliffDuration: 1000n,
          vestingDuration: 3000n,
          startUnlockPercentage: '100000000000000000',
          cliffUnlockPercentage: '50000000000000000',
          pieceDuration: 0n,
          isFixedStart: true,
        },
        1_000_000_000n,
        9999n,
      ),
    ).toEqual({
      chainKind: 'evm',
      startTime: 1000n,
      cliffTime: 2000n,
      endTime: 5000n,
      amount: 1_000_000_000n,
      startUnlockPercentage: 100_000_000_000_000_000n,
      cliffUnlockPercentage: 50_000_000_000_000_000n,
      pieceDuration: 0n,
    });
  });

  it('flexible start substitutes `now`', () => {
    expect(
      streamTermsFromEvmPreset(
        {
          startTime: 1000n,
          cliffDuration: 0n,
          vestingDuration: 100n,
          startUnlockPercentage: '0',
          cliffUnlockPercentage: '0',
          pieceDuration: 0n,
          isFixedStart: false,
        },
        1n,
        777n,
      ).startTime,
    ).toBe(777n);
  });
});

describe('streamTermsFromSolanaPreset [golden]', () => {
  it('converts BPS→WAD_SOL ((bps*1e9)/10000) and decodes 32-byte pieceDuration', () => {
    const pd = new Array(32).fill(0);
    pd[23] = 1; // monthly mode-1
    pd[31] = 1;
    const data = streamTermsFromSolanaPreset(
      {
        startTime: 1000n,
        cliffDuration: 1000n,
        vestingDuration: 3000n,
        startUnlockBps: 1000, // 10%
        cliffUnlockBps: 500, // 5%
        pieceDuration: pd,
        isFixedStart: true,
      },
      1_000_000_000n,
      9999n,
    );
    expect(data.chainKind).toBe('solana');
    expect(data.startUnlockPercentage).toBe((1000n * WAD_SOL) / 10_000n);
    expect(data.cliffUnlockPercentage).toBe((500n * WAD_SOL) / 10_000n);
    expect(data.pieceDuration).toBe(ENCODED.monthly);
    expect(data.cliffTime).toBe(2000n);
    expect(data.endTime).toBe(5000n);
  });
});

// ---------------------------------------------------------------------------
// preset normalizers — wire → NormalizedPreset (decode parity)
// ---------------------------------------------------------------------------

describe('normalizeEvmStreamPreset — wire decode parity [golden]', () => {
  it('decodes wad percents, raw seconds, raw pieceDuration; chainKind evm', () => {
    expect(
      normalizeEvmStreamPreset({
        cliffDuration: '15638400',
        vestingDuration: 31_536_000n,
        pieceDuration: ((1n << 64n) | 1n).toString(),
        startUnlockPercentage: '100000000000000000', // 10%
        cliffUnlockPercentage: '50000000000000000', // 5%
        startTime: '1767225600',
        isFixedStart: true,
        lock: '0xabc',
      }),
    ).toEqual({
      chainKind: 'evm',
      cliffSeconds: 15_638_400n,
      vestingSeconds: 31_536_000n,
      pieceDuration: (1n << 64n) | 1n,
      startUnlockPercent: 10,
      cliffUnlockPercent: 5,
      startTimeUnix: 1_767_225_600n,
      isFixedStart: true,
      lock: '0xabc',
    });
  });
});

describe('normalizeSolanaStreamPreset — wire decode parity [golden]', () => {
  it('decodes bps percents, 32-byte pieceDuration, lockProgram→lock; chainKind solana', () => {
    const pd = new Array(32).fill(0);
    pd[23] = 1;
    pd[31] = 3; // quarterly
    expect(
      normalizeSolanaStreamPreset({
        cliffDuration: 100,
        vestingDuration: 200,
        pieceDuration: pd,
        startUnlockBps: 1000, // 10%
        cliffUnlockBps: 250, // 2.5%
        startTime: 5,
        isFixedStart: false,
        lockProgram: 'SoLpRoGrAm',
      }),
    ).toEqual({
      chainKind: 'solana',
      cliffSeconds: 100n,
      vestingSeconds: 200n,
      pieceDuration: (1n << 64n) | 3n,
      startUnlockPercent: 10,
      cliffUnlockPercent: 2.5,
      startTimeUnix: 5n,
      isFixedStart: false,
      lock: 'SoLpRoGrAm',
    });
  });
});
