import { describe, expect, it } from "vitest"
import { configuratorsMatch, expectedConfigurators } from "./configurators"

// [golden-test] These keccak256(toBytes(code)) outputs are relay-payload
// sensitive — the configurator hashes the relay/on-chain claim-root path
// verifies against. They MUST stay byte-identical across refactors.
describe("expectedConfigurators (golden)", () => {
  it("empty configuration → [] (empty = revoke semantics)", () => {
    expect(expectedConfigurators("")).toEqual([])
  })

  it("single code", () => {
    expect(expectedConfigurators("alpha")).toEqual([
      "0x6dfc21ac0c8c2db036305d8bc6f887630d35e156f37d5a7e2275bc05bc004846",
    ])
  })

  it("colon-delimited multi code preserves order", () => {
    expect(expectedConfigurators("a:b:c")).toEqual([
      "0x3ac225168df54212a25c1c01fd35bebfea408fdac2e31ddd6f80a4bbf9a5f1cb",
      "0xb5553de315e0edf504d9150af82dafa5c4667fa618ed0a6f19c69b41166c5510",
      "0x0b42b6393c1f53060fe3ddbfcd7aadcca894465a5a438f69c87d790b2299b9b2",
    ])
  })
})

describe("configuratorsMatch", () => {
  it("null on-chain matches only empty expected (revoked batch)", () => {
    expect(configuratorsMatch([], null)).toBe(true)
    expect(configuratorsMatch(["0xabc"] as never, null)).toBe(false)
  })

  it("length mismatch → false", () => {
    expect(configuratorsMatch(expectedConfigurators("a:b"), ["0x3ac2"] as never)).toBe(
      false,
    )
  })

  it("case-insensitive index compare", () => {
    const expected = expectedConfigurators("alpha")
    const onChain = [expected[0].toUpperCase() as `0x${string}`]
    expect(configuratorsMatch(expected, onChain)).toBe(true)
  })
})
