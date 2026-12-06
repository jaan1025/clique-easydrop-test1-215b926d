import { describe, expect, it } from "vitest"
import { deriveHandlerHash } from "./handler"
import { computeMerkleRoot, computeMerkleRootFromHash } from "./merkle"

const checksum = "0x52908400098527886E0F7030069857D2E4169EE7"
const vectors = [
  [checksum, "0x230384ee3dd9c50a472b7c484e4f240992944dd7ee958ef49f16aafe6114278f"],
  [checksum.toLowerCase(), "0x3c18f9ce4bb0652b4ec09d603664332510f7ce19e1a0f0dee232050c281114ce"],
  ["did:privy:axis-creator", "0x2f2d791dc547fc54bd955c762475409bea9488c6954b92a1c02d2f02b593fbb7"],
] as const
describe("dynamic handler wire parity with ACS", () => {
  it.each(vectors)("hashes exact UTF-8 bytes of %s", (handler, expected) => {
    expect(deriveHandlerHash(handler, true)).toBe(expected)
    for (const proof of [[], [`0x${"aa".repeat(32)}` as const]]) {
      expect(
        computeMerkleRoot("evm", { handler, dynamicRecipient: true, amount: 100n, proof }),
      ).toBe(computeMerkleRootFromHash("evm", { handlerHash: expected, amount: 100n, proof }))
    }
  })
  it("preserves static address bytes and the original Solana branch", () => {
    for (const handler of [checksum, checksum.toLowerCase()]) {
      expect(deriveHandlerHash(handler, false)).toBe(
        "0x44f7a27702cc2c69a804db92651a33ddb33fdc957535cc945618ee31046be6f6",
      )
      expect(
        computeMerkleRoot("solana", { handler, proof: [], amount: 100n, dynamicRecipient: true }),
      ).toBe(computeMerkleRoot("solana", { handler, proof: [], amount: 100n }))
    }
  })
})
