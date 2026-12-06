import { describe, expect, it } from 'vitest'

import {
  ADDRESS_TRUNCATE_PREFIX,
  ADDRESS_TRUNCATE_SUFFIX,
  truncateAddress,
} from './address'

// Characterization tests for the pure `truncateAddress` string helper. Capture
// the CURRENT behavior, including boundary/edge branches.

describe('truncateAddress', () => {
  it('exposes the documented default prefix/suffix constants', () => {
    expect(ADDRESS_TRUNCATE_PREFIX).toBe(10)
    expect(ADDRESS_TRUNCATE_SUFFIX).toBe(6)
  })

  it('truncates a full EVM address with default prefix/suffix and ellipsis', () => {
    const addr = `0x${'a'.repeat(40)}` // length 42 > 10 + 6
    expect(truncateAddress(addr)).toBe('0xaaaaaaaa…aaaaaa')
  })

  it('returns the input verbatim when length <= prefix + suffix', () => {
    // default boundary is 16; a 16-char string does NOT shrink
    expect(truncateAddress('1234567890123456')).toBe('1234567890123456')
    expect(truncateAddress('0xabc')).toBe('0xabc')
  })

  it('truncates one char past the boundary (length 17)', () => {
    expect(truncateAddress('12345678901234567')).toBe('1234567890…234567')
  })

  it('honors custom prefix, suffix, and a multi-char ellipsis', () => {
    const addr = `0x${'b'.repeat(40)}`
    expect(truncateAddress(addr, { prefix: 4, suffix: 4, ellipsis: '...' })).toBe(
      '0xbb...bbbb',
    )
  })

  it('returns "" for empty input', () => {
    expect(truncateAddress('')).toBe('')
  })

  it('prefix:0 / suffix:0 — empty both sides, yielding just the ellipsis', () => {
    expect(truncateAddress('abcdef', { prefix: 0, suffix: 0 })).toBe('…')
  })

  it('prefix larger than the string still composes prefix + ellipsis + suffix', () => {
    // length 6 <= 100 + 6 → no truncation, returns verbatim
    expect(truncateAddress('abcdef', { prefix: 100, suffix: 6 })).toBe('abcdef')
  })
})
