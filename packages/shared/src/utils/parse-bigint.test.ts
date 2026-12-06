import { describe, expect, it } from 'vitest'

import { toBigInt } from './parse-bigint'

// Edge-branch characterization for `toBigInt`. The common cases are covered in
// number.test.ts; this fills the untested branches: hex sign/case variants,
// scientific notation that is/isn't an integer, signed-zero, whitespace,
// non-finite numbers, and the various throw paths.

describe('toBigInt — hex branch', () => {
  it('accepts uppercase 0X prefix', () => {
    expect(toBigInt('0X1F')).toBe(31n)
  })

  it('accepts a leading + on hex', () => {
    expect(toBigInt('+0xff')).toBe(255n)
  })

  it('throws on a bare 0x with no digits (falls through to integer parse)', () => {
    expect(() => toBigInt('0x')).toThrow('invalid integer string')
  })

  it('throws on invalid hex digits (falls through to integer parse)', () => {
    expect(() => toBigInt('0xG')).toThrow('invalid integer string')
  })
})

describe('toBigInt — scientific notation', () => {
  it('resolves a fractional coefficient that lands on an integer', () => {
    expect(toBigInt('1.5e1')).toBe(15n)
    expect(toBigInt('100e-2')).toBe(1n)
    expect(toBigInt('.0e0')).toBe(0n)
    expect(toBigInt('+.5e3')).toBe(500n)
  })

  it('throws when the result would be a non-integer (negative shift, not divisible)', () => {
    expect(() => toBigInt('1e-2')).toThrow('results in a non-integer')
    expect(() => toBigInt('1.23e1')).toThrow('results in a non-integer')
  })

  it('throws on malformed scientific notation', () => {
    expect(() => toBigInt('1e')).toThrow('invalid scientific notation format')
    expect(() => toBigInt('e5')).toThrow('invalid scientific notation format')
  })
})

describe('toBigInt — decimal & signed-zero', () => {
  it('collapses signed/zero-fraction zeros to 0n', () => {
    expect(toBigInt('-0')).toBe(0n)
    expect(toBigInt('0.0')).toBe(0n)
    expect(toBigInt('-0.000')).toBe(0n)
  })

  it('trims surrounding whitespace before parsing', () => {
    expect(toBigInt('  42  ')).toBe(42n)
  })

  it('strips a mix of comma/underscore/space separators', () => {
    expect(toBigInt('12,34_5 6')).toBe(123456n)
  })
})

describe('toBigInt — number inputs', () => {
  it('throws for a non-integer number (stringifies to a decimal)', () => {
    expect(() => toBigInt(1.5)).toThrow('zero fractional part')
  })

  it('throws for NaN (stringifies to "NaN")', () => {
    expect(() => toBigInt(Number.NaN)).toThrow('invalid integer string')
  })

  it('expands a large number printed in JS scientific notation', () => {
    // (1e21).toString() === "1e+21" → goes through the scientific branch
    expect(toBigInt(1e21)).toBe(1_000_000_000_000_000_000_000n)
  })
})
