import { describe, expect, it } from "vitest"
import { resolvePartialClaimable } from "./partial-claim"

describe("resolvePartialClaimable", () => {
  const allocation = 1000n

  it("full release, never claimed → claimable full, not partial", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 1000n, consumed: 0n }),
    ).toEqual({ kind: "claimable", claimableNow: 1000n, partial: false })
  })

  it("partial release, never claimed → claimable the released slice, partial", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 400n, consumed: 0n }),
    ).toEqual({ kind: "claimable", claimableNow: 400n, partial: true })
  })

  it("release grew past prior consumption → claimable the delta", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 700n, consumed: 400n }),
    ).toEqual({ kind: "claimable", claimableNow: 300n, partial: true })
  })

  it("final tranche (released reaches allocation) → delta, not partial", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 1000n, consumed: 700n }),
    ).toEqual({ kind: "claimable", claimableNow: 300n, partial: false })
  })

  it("nothing released yet (provider gate closed) → nothing-released", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 0n, consumed: 0n }),
    ).toEqual({ kind: "nothing-released" })
  })

  it("released 0 with prior consumption still → nothing-released", () => {
    // A provider regression (release cap moved backwards) reads the same as a
    // closed gate to the admin — never `exhausted`, which would imply the cap
    // was reached.
    expect(
      resolvePartialClaimable({ allocation, released: 0n, consumed: 400n }),
    ).toEqual({ kind: "nothing-released" })
  })

  it("consumed caught up with the release cap → exhausted", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 400n, consumed: 400n }),
    ).toEqual({ kind: "exhausted" })
  })

  it("consumed beyond the cap (provider moved backwards) → exhausted", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 300n, consumed: 400n }),
    ).toEqual({ kind: "exhausted" })
  })

  it("fully consumed allocation → exhausted", () => {
    expect(
      resolvePartialClaimable({ allocation, released: 1000n, consumed: 1000n }),
    ).toEqual({ kind: "exhausted" })
  })

  it("provider over-release (released > allocation) → over-released", () => {
    // The contract reverts `_amount < _released`; surface the misconfig
    // before any signature is issued.
    expect(
      resolvePartialClaimable({ allocation, released: 1001n, consumed: 0n }),
    ).toEqual({ kind: "over-released", released: 1001n, allocation })
  })

  it("negative released (defensive) → nothing-released", () => {
    expect(
      resolvePartialClaimable({ allocation, released: -1n, consumed: 0n }),
    ).toEqual({ kind: "nothing-released" })
  })
})
