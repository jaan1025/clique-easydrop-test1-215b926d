import { describe, expect, it } from 'vitest'

import { isNil, isPlainObject } from './predicate'

// Golden behaviors captured from es-toolkit@1.45.1 (the dependency these ports
// replaced).
describe('isNil', () => {
  it('is true only for null and undefined', () => {
    expect(isNil(null)).toBe(true)
    expect(isNil(undefined)).toBe(true)
  })

  it('is false for every other falsy / defined value', () => {
    expect(isNil(0)).toBe(false)
    expect(isNil('')).toBe(false)
    expect(isNil(false)).toBe(false)
    expect(isNil(Number.NaN)).toBe(false)
    expect(isNil({})).toBe(false)
  })
})

describe('isPlainObject', () => {
  it('is true for object literals and null-prototype objects', () => {
    expect(isPlainObject({})).toBe(true)
    expect(isPlainObject({ a: 1 })).toBe(true)
    expect(isPlainObject(Object.create(null))).toBe(true)
    expect(isPlainObject(Object.create(Object.prototype))).toBe(true)
  })

  it('is false for arrays, class instances, functions, and non-objects', () => {
    expect(isPlainObject([])).toBe(false)
    expect(isPlainObject(new Date())).toBe(false)
    expect(isPlainObject(new Map())).toBe(false)
    expect(isPlainObject(/re/)).toBe(false)
    expect(isPlainObject(() => {})).toBe(false)
    expect(isPlainObject(null)).toBe(false)
    expect(isPlainObject(undefined)).toBe(false)
    expect(isPlainObject(5)).toBe(false)
    expect(isPlainObject('x')).toBe(false)
  })
})
