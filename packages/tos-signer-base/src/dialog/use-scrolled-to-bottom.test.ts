import { describe, expect, it } from 'vitest'

import { isAtBottom } from './use-scrolled-to-bottom'

describe('isAtBottom', () => {
  it('is true when the content fits without scrolling (short ToS — the stuck-Accept case)', () => {
    // scrollHeight === clientHeight → nothing to scroll → already "at bottom".
    expect(isAtBottom({ scrollHeight: 100, scrollTop: 0, clientHeight: 100 })).toBe(true)
  })

  it('is false when long content has not been scrolled yet', () => {
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 0, clientHeight: 200 })).toBe(false)
  })

  it('is true once scrolled to the bottom (within default 2px slack)', () => {
    // 1000 - 799 - 200 = 1 <= 2
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 799, clientHeight: 200 })).toBe(true)
  })

  it('is false just shy of the bottom (beyond slack)', () => {
    // 1000 - 700 - 200 = 100 > 2
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 700, clientHeight: 200 })).toBe(false)
  })
})
