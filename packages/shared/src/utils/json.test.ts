import { describe, expect, it } from 'vitest'

import { safeJSONStringify } from './json'

// Characterization tests for the bigint-tolerant JSON stringifier. The only
// special behavior is that `bigint` values serialize as their decimal string.

describe('safeJSONStringify', () => {
  it('serializes a top-level bigint as a decimal string', () => {
    expect(safeJSONStringify(123n)).toBe('"123"')
  })

  it('serializes nested and array bigints as strings', () => {
    expect(safeJSONStringify({ a: 1n, b: [2n] })).toBe('{"a":"1","b":["2"]}')
  })

  it('handles negative and very large bigints', () => {
    expect(safeJSONStringify(-5n)).toBe('"-5"')
    expect(safeJSONStringify(10n ** 30n)).toBe(`"${(10n ** 30n).toString()}"`)
  })

  it('passes through ordinary JSON values unchanged', () => {
    expect(safeJSONStringify({ x: 1, y: 's', z: null })).toBe(
      '{"x":1,"y":"s","z":null}',
    )
    expect(safeJSONStringify([true, false])).toBe('[true,false]')
  })

  it('returns undefined for an undefined input (JSON.stringify semantics)', () => {
    // JSON.stringify(undefined) returns the value `undefined`, not a string.
    expect(safeJSONStringify(undefined)).toBeUndefined()
  })

  it('drops undefined object properties and functions (JSON.stringify semantics)', () => {
    expect(safeJSONStringify({ a: undefined, b: () => 1, c: 2 })).toBe('{"c":2}')
  })
})
