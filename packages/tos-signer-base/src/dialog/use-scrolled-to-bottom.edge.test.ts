import { describe, expect, it } from 'vitest'

import { isAtBottom } from './use-scrolled-to-bottom'

// Edge-case characterization for isAtBottom — fills branches not covered by
// use-scrolled-to-bottom.test.ts (which covers the happy path and the default
// 2px slack). These assert CURRENT behavior; do not change source.

describe('isAtBottom — custom slack', () => {
  it('uses the supplied slack value, not the default 2', () => {
    // gap = 1000 - 750 - 200 = 50; true only with slack >= 50
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 750, clientHeight: 200 }, 50)).toBe(true)
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 750, clientHeight: 200 }, 49)).toBe(false)
  })

  it('slack = 0 requires exact pixel-perfect scroll', () => {
    // 100 - 100 - 0 = 0 <= 0 → true
    expect(isAtBottom({ scrollHeight: 100, scrollTop: 100, clientHeight: 0 }, 0)).toBe(true)
    // 100 - 99 - 0 = 1 > 0 → false
    expect(isAtBottom({ scrollHeight: 100, scrollTop: 99, clientHeight: 0 }, 0)).toBe(false)
  })

  it('negative slack: even scrollHeight === clientHeight is NOT bottom', () => {
    // gap = 100 - 0 - 100 = 0; 0 <= -1 is false
    expect(isAtBottom({ scrollHeight: 100, scrollTop: 0, clientHeight: 100 }, -1)).toBe(false)
  })
})

describe('isAtBottom — zero-dimension elements', () => {
  it('all zeros: scrollHeight=0, scrollTop=0, clientHeight=0 → at bottom', () => {
    // 0 - 0 - 0 = 0 <= 2 → true
    expect(isAtBottom({ scrollHeight: 0, scrollTop: 0, clientHeight: 0 })).toBe(true)
  })

  it('zero-height container with content is not scrolled', () => {
    // scrollHeight=500, clientHeight=0, scrollTop=0 → gap=500 > 2 → false
    expect(isAtBottom({ scrollHeight: 500, scrollTop: 0, clientHeight: 0 })).toBe(false)
  })
})

describe('isAtBottom — browser quirks', () => {
  it('negative scrollTop (iOS bounce-back over-scroll): gap < 0 → at bottom', () => {
    // iOS can briefly give scrollTop < 0 during rubber-band; gap = 100 - (-5) - 100 = 5 > 2 → false
    // NOTE: this tests current math behavior; iOS over-scroll at top means gap is LARGER, so false
    expect(isAtBottom({ scrollHeight: 100, scrollTop: -5, clientHeight: 100 })).toBe(false)
  })

  it('scrollTop slightly beyond max (iOS over-scroll at bottom): gap < 0 → true', () => {
    // scrollTop > scrollHeight - clientHeight; gap = 100 - 105 - 0 = -5 <= 2 → true
    // Over-scrolled past the bottom should still be "at bottom"
    expect(isAtBottom({ scrollHeight: 100, scrollTop: 105, clientHeight: 0 })).toBe(true)
  })

  it('exact boundary: gap exactly equals slack → at bottom (inclusive)', () => {
    // gap = 1000 - 798 - 200 = 2; 2 <= 2 → true (boundary inclusive)
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 798, clientHeight: 200 })).toBe(true)
  })

  it('exact boundary: gap one above slack → not at bottom', () => {
    // gap = 1000 - 797 - 200 = 3; 3 <= 2 → false
    expect(isAtBottom({ scrollHeight: 1000, scrollTop: 797, clientHeight: 200 })).toBe(false)
  })
})

describe('isAtBottom — large / floating values', () => {
  it('very long content not yet scrolled', () => {
    expect(isAtBottom({ scrollHeight: 1_000_000, scrollTop: 0, clientHeight: 800 })).toBe(false)
  })

  it('very long content scrolled fully', () => {
    // gap = 1_000_000 - 999_199 - 800 = 1 <= 2 → true
    expect(isAtBottom({ scrollHeight: 1_000_000, scrollTop: 999_199, clientHeight: 800 })).toBe(
      true,
    )
  })
})
