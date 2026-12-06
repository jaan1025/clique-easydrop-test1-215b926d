import { describe, expect, it } from 'vitest';
import {
  BPS,
  PERCENT_DECIMALS,
  WAD_EVM,
  WAD_SOL,
  toWadPercentViaBps,
  percentFromBps,
  percentFromSolWad,
  percentFromWad,
  toBps,
  toWadPercent,
  wadFor,
} from './scale';

describe('scale constants [golden-test]', () => {
  it('pins the WAD/BPS table', () => {
    expect(WAD_EVM).toBe(10n ** 18n);
    // D19 drift guard: must equal 1e9; the chains-solana borsh WAD pins the same.
    expect(WAD_SOL).toBe(1_000_000_000n);
    expect(BPS).toBe(10_000n);
    expect(PERCENT_DECIMALS).toEqual({ evm: 18, solana: 4 });
  });

  it('derives wad from chainKind, never the reverse (M1)', () => {
    expect(wadFor('evm')).toBe(WAD_EVM);
    expect(wadFor('solana')).toBe(WAD_SOL);
  });
});

describe('toWadPercent [golden-test]', () => {
  it('matches legacy EVM output', () => {
    expect(toWadPercent(10, 'evm')).toBe('100000000000000000');
    expect(toWadPercent(2.5, 'evm')).toBe('25000000000000000');
  });
  it('matches legacy Solana output', () => {
    expect(toWadPercent(10, 'solana')).toBe('1000');
    expect(toWadPercent(100, 'solana')).toBe('10000');
  });
});

describe('percentFromWad [golden-test]', () => {
  it('inverts EVM/Solana wad', () => {
    expect(percentFromWad('100000000000000000', 'evm')).toBe(10);
    expect(percentFromWad('1000', 'solana')).toBe(10);
    expect(percentFromWad(25000000000000000n, 'evm')).toBe(2.5);
  });
  it('throws on missing input rather than silently returning 0 (L4)', () => {
    expect(() => percentFromWad(undefined, 'evm')).toThrow();
  });
});

describe('percentFromSolWad', () => {
  it('reads the 1e9-scale penalty rates back as percent', () => {
    expect(percentFromSolWad(1_000_000_000n)).toBe(100);
    expect(percentFromSolWad(500_000_000n)).toBe(50);
    expect(percentFromSolWad(0n)).toBe(0);
    // Round-trips the write path: toWadPercentViaBps(33.33, 'solana') = 333_300_000.
    expect(percentFromSolWad(333_300_000n)).toBe(33.33);
  });
});

describe('percentFromBps [golden-test]', () => {
  it('matches legacy', () => {
    expect(percentFromBps(1000)).toBe(10);
    expect(percentFromBps(10000)).toBe(100);
  });
});

describe('toBps [golden-test]', () => {
  it('quantizes percent to integer basis points (Math.round)', () => {
    expect(toBps(10)).toBe(1000n);
    expect(toBps(2.5)).toBe(250n);
    expect(toBps(33.33)).toBe(3333n);
    // sub-bps precision rounds to the nearest integer bp (round-half-up)
    expect(toBps(12.345)).toBe(1235n); // Math.round(1234.5) = 1235
    expect(toBps(0.005)).toBe(1n);
    expect(toBps(0.004)).toBe(0n);
  });
});

describe('toWadPercentViaBps [golden-test]', () => {
  it('matches legacy integer-bps EVM output', () => {
    expect(toWadPercentViaBps(10, 'evm')).toBe('100000000000000000');
    expect(toWadPercentViaBps(2.5, 'evm')).toBe('25000000000000000');
    expect(toWadPercentViaBps(0.01, 'evm')).toBe('100000000000000');
  });
  it('matches legacy integer-bps Solana output', () => {
    expect(toWadPercentViaBps(10, 'solana')).toBe('100000000');
    expect(toWadPercentViaBps(100, 'solana')).toBe('1000000000');
  });
  it('DIVERGES from toWadPercent on sub-bps-precise percents (must stay distinct)', () => {
    // integer-bps quantization (toBps → 1234 bps) vs parseUnits full precision
    expect(toWadPercentViaBps(12.345, 'evm')).toBe('123500000000000000');
    expect(toWadPercent(12.345, 'evm')).toBe('123450000000000000');
    expect(toWadPercentViaBps(12.345, 'evm')).not.toBe(toWadPercent(12.345, 'evm'));

    expect(toWadPercentViaBps(0.125, 'solana')).toBe('1300000');
    expect(toWadPercent(0.125, 'solana')).toBe('13');
    expect(toWadPercentViaBps(0.125, 'solana')).not.toBe(toWadPercent(0.125, 'solana'));
  });
});
