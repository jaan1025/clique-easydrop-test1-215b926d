import { describe, expect, it } from 'vitest'

import {
  bigIntToDisplayNumber,
  formatBigintAmount,
  formatTokenNumber,
  parseRawAmount,
  toLocaleString,
} from './token-display'

// Edge-branch characterization for the token-display formatters. The common
// cases are covered in number.test.ts; this fills the untested branches.

describe('toLocaleString — edges', () => {
  it('formats zero without a fractional part', () => {
    expect(toLocaleString(0)).toBe('0')
  })

  it('passes through arbitrary Intl options (e.g. style: currency)', () => {
    // The spread of `options` overrides the default minimumFractionDigits: 0,
    // so currency formatting keeps the trailing-zero trimming behavior here:
    // 1234.5 → "$1,234.5" (current behavior; no forced 2-decimal padding).
    expect(
      toLocaleString(1234.5, { style: 'currency', currency: 'USD' }),
    ).toBe('$1,234.5')
  })
})

describe('formatTokenNumber — edges', () => {
  it('formats -0 as the string "-0" (toLocaleString of -0, current behavior)', () => {
    expect(formatTokenNumber(-0)).toBe('-0')
  })

  it('respects a custom (smaller) maxDecimals', () => {
    expect(formatTokenNumber(1.23456789, 2)).toBe('1.23')
  })

  it('returns "0" for -Infinity', () => {
    expect(formatTokenNumber(Number.NEGATIVE_INFINITY)).toBe('0')
  })
})

describe('bigIntToDisplayNumber — edges', () => {
  it('returns 0 for an exact-zero raw amount', () => {
    expect(bigIntToDisplayNumber(0n, 6)).toBe(0)
  })

  it('treats negative decimals like the <= 0 plain-cast branch', () => {
    expect(bigIntToDisplayNumber(123n, -2)).toBe(123)
  })

  it('returns 0 when the scaled decimal overflows to a non-finite number', () => {
    // 10n**400 / 1 → "1e+400" → Number(...) === Infinity → falls back to 0.
    expect(bigIntToDisplayNumber(10n ** 400n, 0)).toBe(0)
  })

  it('returns 0 when a huge whole part overflows even with decimals applied', () => {
    expect(bigIntToDisplayNumber(10n ** 400n, 6)).toBe(0)
  })
})

describe('formatBigintAmount — edges', () => {
  it('returns 0 for an explicit undefined raw', () => {
    expect(formatBigintAmount(undefined, 6)).toBe(0)
  })

  it('handles a negative raw amount through the delegate', () => {
    expect(formatBigintAmount(-1_500_000n, 6)).toBe(-1.5)
  })
})

// Characterization for the raw-string → display-number parser (was the
// duplicated app-level `formatRawAmount`). Pins the empty guard, the
// bigint-parse path, and both catch-branch fallbacks.
describe('parseRawAmount — edges', () => {
  it('returns 0 for empty string input', () => {
    expect(parseRawAmount('', 6)).toBe(0)
  })

  it('parses a valid raw base-unit string shifted by decimals', () => {
    expect(parseRawAmount('1500000', 6)).toBe(1.5)
  })

  it('treats decimals <= 0 as a plain integer parse', () => {
    expect(parseRawAmount('42', 0)).toBe(42)
  })

  it('falls back to Number(raw) for an unparseable string when decimals <= 0', () => {
    // "1.5" throws in BigInt() → catch → decimals <= 0 → Number("1.5") === 1.5
    expect(parseRawAmount('1.5', 0)).toBe(1.5)
  })

  it('falls back to 0 for an unparseable string when decimals > 0', () => {
    expect(parseRawAmount('1.5', 6)).toBe(0)
  })

  it('falls back to 0 for NaN-producing garbage even at decimals <= 0', () => {
    // BigInt("abc") throws → catch → Number("abc") === NaN → NaN || 0 → 0
    expect(parseRawAmount('abc', 0)).toBe(0)
  })
})
