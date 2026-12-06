import { describe, expect, it } from 'vitest'

import { camelCaseDeep, snakeCaseDeep } from './case-deep'

describe('camelCaseDeep', () => {
  it('camelCases nested object keys', () => {
    expect(
      camelCaseDeep({ first_name: 'a', nested_obj: { last_name: 'b' } }),
    ).toEqual({ firstName: 'a', nestedObj: { lastName: 'b' } })
  })

  it('recurses into arrays', () => {
    expect(camelCaseDeep([{ a_b: 1 }, { c_d: 2 }])).toEqual([
      { aB: 1 },
      { cD: 2 },
    ])
  })

  it('leaves non-object leaves untouched', () => {
    expect(camelCaseDeep(5)).toBe(5)
    expect(camelCaseDeep('x')).toBe('x')
    expect(camelCaseDeep(null)).toBe(null)
  })
})

describe('snakeCaseDeep', () => {
  it('snake_cases nested object keys', () => {
    expect(
      snakeCaseDeep({ firstName: 'a', nestedObj: { lastName: 'b' } }),
    ).toEqual({ first_name: 'a', nested_obj: { last_name: 'b' } })
  })

  it('recurses into arrays', () => {
    expect(snakeCaseDeep([{ aB: 1 }])).toEqual([{ a_b: 1 }])
  })

  it('round-trips with camelCaseDeep on camel input', () => {
    const camel = { firstName: 'a', nested: { lastName: 'b' } }
    expect(camelCaseDeep(snakeCaseDeep(camel))).toEqual(camel)
  })
})
