import { describe, expect, it } from 'vitest';
import {
  decodePieceDuration,
  pieceDurationFromSolanaBytes,
} from '../stream/piece-duration';
import {
  encodePieceDuration,
  pieceDurationToInterval,
} from './piece-duration';
import type { UnlockInterval } from './types';

const ENCODE: Record<UnlockInterval, bigint> = {
  continuous: 0n,
  daily: 86_400n,
  weekly: 604_800n,
  monthly: 18446744073709551617n, // (1<<64)|1
  quarterly: 18446744073709551619n, // (1<<64)|3
  yearly: 18446744073709551628n, // (1<<64)|12
};

describe('encodePieceDuration [golden-test]', () => {
  it('reproduces the legacy 256-bit encoding for every interval', () => {
    for (const [interval, value] of Object.entries(ENCODE)) {
      expect(encodePieceDuration(interval as UnlockInterval)).toBe(value);
    }
  });
});

describe('decodePieceDuration [golden-test]', () => {
  it('splits mode + interval', () => {
    expect(decodePieceDuration(86_400n)).toEqual({ mode: 0n, interval: 86_400n });
    expect(decodePieceDuration(ENCODE.monthly)).toEqual({
      mode: 1n,
      interval: 1n,
    });
    expect(decodePieceDuration(ENCODE.yearly)).toEqual({
      mode: 1n,
      interval: 12n,
    });
  });
});

describe('pieceDurationToInterval (typed result, no console fallback — L1)', () => {
  it('round-trips every canonical interval', () => {
    for (const interval of Object.keys(ENCODE) as UnlockInterval[]) {
      expect(pieceDurationToInterval(ENCODE[interval])).toEqual({
        ok: true,
        interval,
      });
    }
  });

  it('returns ok:false for an unrecognized value instead of falling back', () => {
    const weird = (1n << 64n) | 7n;
    expect(pieceDurationToInterval(weird)).toEqual({ ok: false, raw: weird });
    expect(pieceDurationToInterval(12345n)).toEqual({ ok: false, raw: 12345n });
  });
});

describe('pieceDurationFromSolanaBytes [golden-test]', () => {
  it('decodes a 32-byte BE monthly (mode 1, interval 1)', () => {
    const b = new Array(32).fill(0);
    b[23] = 1;
    b[31] = 1;
    expect(pieceDurationFromSolanaBytes(b)).toBe(ENCODE.monthly);
  });

  it('decodes a 32-byte BE daily (mode 0, interval 86400)', () => {
    const b = new Array(32).fill(0);
    // 86400 = 0x015180
    b[29] = 0x01;
    b[30] = 0x51;
    b[31] = 0x80;
    expect(pieceDurationFromSolanaBytes(b)).toBe(86_400n);
  });

  it('accepts a Uint8Array identically', () => {
    const b = new Uint8Array(32);
    b[23] = 1;
    b[31] = 12;
    expect(pieceDurationFromSolanaBytes(b)).toBe(ENCODE.yearly);
  });
});
