import { describe, expect, it } from 'vitest'

import { floor } from './floor'

// Edge-branch characterization for `floor` (the es-toolkit/compat port). The
// happy path is covered in number.test.ts; this fills the untested branches:
// -0 handling, negative precision, string precision, precision clamp, and the
// non-finite inputs.

describe('floor — edge branches', () => {
  it('preserves -0 at precision 0', () => {
    expect(Object.is(floor(-0), -0)).toBe(true)
  })

  it('floors a small negative toward -Infinity at precision>0 (not toward 0)', () => {
    // floor(-0.0001, 2) → -0.01 (rounds toward -Infinity, NOT toward zero).
    expect(floor(-0.0001, 2)).toBe(-0.01)
    expect(Object.is(floor(-0.0001, 2), -0)).toBe(false)
  })

  it('handles negative precision (floors to tens / hundreds)', () => {
    expect(floor(5.5, -1)).toBe(0)
    expect(floor(55.5, -1)).toBe(50)
  })

  it('coerces a string precision via parseInt', () => {
    // @ts-expect-error — exercise the String(precision) parse path
    expect(floor(1.239, '2')).toBe(1.23)
  })

  it('clamps precision to 292 (very large precision is a no-op for normal numbers)', () => {
    expect(floor(1.23456789, 400)).toBe(1.23456789)
    expect(floor(1.999999, 300)).toBe(1.999999)
  })

  it('floor(NaN) is NaN at any precision', () => {
    expect(Number.isNaN(floor(Number.NaN))).toBe(true)
    expect(Number.isNaN(floor(Number.NaN, 2))).toBe(true)
  })

  it('Infinity at precision 0 stays Infinity, but at precision>0 becomes NaN (current behavior)', () => {
    // precision 0 → Math.floor(Infinity) === Infinity
    expect(floor(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY)
    expect(floor(Number.NEGATIVE_INFINITY)).toBe(Number.NEGATIVE_INFINITY)
    // precision>0 → Number("Infinitye-2") === NaN. Sharp edge, captured as-is.
    expect(Number.isNaN(floor(Number.POSITIVE_INFINITY, 2))).toBe(true)
  })
})
