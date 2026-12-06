import { describe, expect, it } from 'vitest'

import { compareBytes32 } from './bytes'

// Golden lock: merkle sorted-pair root folding depends on this ordering being
// byte-identical forever (an idempotency input). Pin the current behavior before
// any refactor moves the consumer (airdrop-base/allocation/merkle/root).
describe('compareBytes32 (golden)', () => {
  const at = (hexByte: string) => '0x' + '00'.repeat(31) + hexByte

  it('orders two bytes32 by big-endian numeric value', () => {
    const a = at('01') // 1
    const b = at('02') // 2
    expect(compareBytes32(a, b)).toBe(-1)
    expect(compareBytes32(b, a)).toBe(1)
    expect(compareBytes32(a, a)).toBe(0)
  })

  it('handles full-width 32-byte values', () => {
    const max = '0x' + 'ff'.repeat(32)
    const one = at('01')
    expect(compareBytes32(one, max)).toBe(-1)
    expect(compareBytes32(max, one)).toBe(1)
    expect(compareBytes32(max, max)).toBe(0)
  })

  it('treats zero and leading-zero hex consistently', () => {
    const zero = '0x' + '00'.repeat(32)
    expect(compareBytes32(zero, at('01'))).toBe(-1)
    expect(compareBytes32(zero, zero)).toBe(0)
  })
})
