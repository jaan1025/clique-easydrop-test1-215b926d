import { describe, expect, it } from 'vitest'

import { assertNever, match, matchPartial, matchUnion } from './match'

describe('match (strict, exhaustive)', () => {
  it('dispatches to the matching arm', () => {
    const r = match('evm' as 'evm' | 'solana', {
      evm: () => 1,
      solana: () => 2,
    })
    expect(r).toBe(1)
  })

  it('throws when no arm covers the value', () => {
    // @ts-expect-error — intentionally omit an arm to exercise the runtime guard
    expect(() => match('solana' as 'evm' | 'solana', { evm: () => 1 })).toThrow()
  })
})

describe('matchPartial (the only wildcard form)', () => {
  it('dispatches to the matching arm when present', () => {
    const r = matchPartial(404 as 200 | 404 | 500, {
      404: () => 'not found',
      _: () => 'other',
    })
    expect(r).toBe('not found')
  })

  it('falls back to the wildcard `_` arm when no specific arm matches', () => {
    const r = matchPartial(500 as 200 | 404 | 500, {
      404: () => 'not found',
      _: () => 'other',
    })
    expect(r).toBe('other')
  })
})

describe('matchUnion', () => {
  type U = { kind: 'a'; x: number } | { kind: 'b'; y: string }
  // Return through a helper so `value` keeps the full union type (a direct
  // `const value: U = { kind: 'b' }` would narrow to the `b` variant).
  const asUnion = (u: U): U => u

  it('hands each arm the member narrowed to its variant', () => {
    const value = asUnion({ kind: 'b', y: 'hi' })
    const r = matchUnion(value, 'kind', {
      a: (m) => `a:${m.x}`,
      b: (m) => `b:${m.y}`,
    })
    expect(r).toBe('b:hi')
  })
})

describe('assertNever', () => {
  it('throws at runtime when reached', () => {
    expect(() => assertNever('boom' as never)).toThrow()
  })
})
