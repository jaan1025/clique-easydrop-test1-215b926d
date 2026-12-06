import { describe, expect, it, vi } from 'vitest'

import {
  bigIntToDisplayNumber,
  floor,
  formatBigintAmount,
  formatTokenNumber,
  toBigInt,
  toLocaleString,
} from './number'

// Golden vectors captured from es-toolkit@1.45.1/compat `floor` (the dependency
// this port replaced).
describe('floor', () => {
  it('floors to a decimal precision (toward -Infinity)', () => {
    expect(floor(1.2367, 3)).toBe(1.236)
    expect(floor(1234.56789, 3)).toBe(1234.567)
    expect(floor(9999.99999, 4)).toBe(9999.9999)
  })

  it('avoids binary-FP error (1.005 floors cleanly)', () => {
    expect(floor(1.005, 2)).toBe(1)
  })

  it('rounds negatives toward -Infinity', () => {
    expect(floor(-1.2367, 3)).toBe(-1.237)
  })

  it('defaults to integer floor at precision 0', () => {
    expect(floor(123.456)).toBe(123)
    expect(floor(1.23, 0)).toBe(1)
  })
})

describe('toLocaleString', () => {
  it('floors to precision (default 3) and formats en-US', () => {
    expect(toLocaleString(1234.56789)).toBe('1,234.567')
    expect(toLocaleString(1000)).toBe('1,000')
  })

  it('honors maximumFractionDigits override', () => {
    expect(toLocaleString(1.23456, { maximumFractionDigits: 2 })).toBe('1.23')
  })

  it('returns empty string for nil', () => {
    // @ts-expect-error — exercise the runtime nil guard
    expect(toLocaleString(undefined)).toBe('')
    // @ts-expect-error — exercise the runtime nil guard
    expect(toLocaleString(null)).toBe('')
  })
})

describe('toBigInt', () => {
  it('passes through bigint', () => {
    expect(toBigInt(42n)).toBe(42n)
  })

  it('coerces integer numbers and strings', () => {
    expect(toBigInt(100)).toBe(100n)
    expect(toBigInt('100')).toBe(100n)
    expect(toBigInt('-5')).toBe(-5n)
    expect(toBigInt('+7')).toBe(7n)
  })

  it('parses hex strings', () => {
    expect(toBigInt('0xff')).toBe(255n)
    expect(toBigInt('-0x10')).toBe(-16n)
  })

  it('parses scientific notation to integers', () => {
    expect(toBigInt('1e18')).toBe(1_000_000_000_000_000_000n)
    expect(toBigInt('-1.23e4')).toBe(-12300n)
    expect(toBigInt('.5e3')).toBe(500n)
  })

  it('strips separators', () => {
    expect(toBigInt('1,000,000')).toBe(1_000_000n)
    expect(toBigInt('1_000')).toBe(1000n)
  })

  it('allows decimals only with a zero fractional part', () => {
    expect(toBigInt('5.000')).toBe(5n)
    expect(() => toBigInt('5.5')).toThrow()
  })

  it('throws on empty / malformed input', () => {
    expect(() => toBigInt('')).toThrow()
    expect(() => toBigInt('abc')).toThrow()
  })
})

describe('formatTokenNumber', () => {
  it('caps at maxDecimals (default 6)', () => {
    expect(formatTokenNumber(0.000123)).toBe('0.000123')
    expect(formatTokenNumber(1.23456789)).toBe('1.234568')
  })

  it('returns "0" for non-finite', () => {
    expect(formatTokenNumber(Number.NaN)).toBe('0')
    expect(formatTokenNumber(Number.POSITIVE_INFINITY)).toBe('0')
  })
})

describe('bigIntToDisplayNumber', () => {
  it('scales by decimals and trims trailing fraction zeros', () => {
    expect(bigIntToDisplayNumber(1_500_000n, 6)).toBe(1.5)
    expect(bigIntToDisplayNumber(1_000_000n, 6)).toBe(1)
    expect(bigIntToDisplayNumber(123n, 6)).toBe(0.000123)
  })

  it('handles negatives', () => {
    expect(bigIntToDisplayNumber(-1_500_000n, 6)).toBe(-1.5)
  })

  it('handles decimals <= 0 as a plain Number cast', () => {
    expect(bigIntToDisplayNumber(42n, 0)).toBe(42)
  })

  it('does NOT call console.warn on precision loss (L8)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const huge = (BigInt(Number.MAX_SAFE_INTEGER) + 10n) * 10n ** 6n
    bigIntToDisplayNumber(huge, 6)
    bigIntToDisplayNumber(BigInt(Number.MAX_SAFE_INTEGER) + 10n, 0)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('formatBigintAmount', () => {
  it('returns 0 for nil', () => {
    expect(formatBigintAmount(undefined, 6)).toBe(0)
  })

  it('delegates to bigIntToDisplayNumber', () => {
    expect(formatBigintAmount(1_500_000n, 6)).toBe(1.5)
    expect(formatBigintAmount(0n, 9)).toBe(0)
  })
})
