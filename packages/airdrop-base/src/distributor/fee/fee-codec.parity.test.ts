import { describe, expect, it } from "vitest"
import { encodeFeeMode, formatBatchFeeConfig } from "./fee-codec"

/**
 * Characterization for the LIVE set-fee wire path.
 *
 * Two codecs coexist in this tree. The one the live `SetFeeModal` actually
 * submits through is this LEGACY app codec `encodeFeeMode(display: FeeMode,
 * chainId)` (set-fee-modal.tsx → encodeFeeMode), NOT the kit's `encodeFee`. Its
 * rate grammar is a decimal *proportion* ("0.05" = 5%); the kit's new
 * `encodeFee` uses a *percent* string ("5"). The integer wire bytes are
 * identical for the same fee (proven against the kit goldens in the kit's
 * codec.test.ts / codec-edge.test.ts), but THIS file pins the bytes the live
 * relay submission actually produces so that path stays byte-stable vs main.
 *
 * Chain ids follow the acs `resolveChainKind` grammar: EVM = EIP-155 numeric
 * string ("1"); Solana = "sol:<cluster>" ("sol:mainnet"). (The backend STORAGE
 * convention of Solana ops under chainId "0" is unrelated — that string
 * classifies as EVM here.) The legacy codec resolves the chain via
 * `resolveChainKind(chainId)` and throws on an unrecognised id.
 */

const EVM = "1"
const SOLANA = "sol:mainnet"

describe("encodeFeeMode EVM — live set-fee wire bytes (parseEther + parseUnits)", () => {
  it("fixed → wei (parseEther/1e18)", () => {
    expect(encodeFeeMode({ fixedFee: "0.05" }, EVM)).toEqual({
      fixedFee: "50000000000000000",
    })
    expect(encodeFeeMode({ fixedFee: "1" }, EVM)).toEqual({
      fixedFee: "1000000000000000000",
    })
  })

  it("single-tier proportion rate → WAD via parseUnits(_,18); min/max → wei", () => {
    expect(
      encodeFeeMode(
        { singleTierFeeRate: { feeRate: "0.05", minFee: "1", maxFee: "10" } },
        EVM,
      ),
    ).toEqual({
      singleTierFeeRate: {
        feeRate: "50000000000000000",
        minFee: "1000000000000000000",
        maxFee: "10000000000000000000",
      },
    })
  })

  it("0.1 proportion → 1e17 WAD (= 10%); zero bounds pass through", () => {
    expect(
      encodeFeeMode(
        { singleTierFeeRate: { feeRate: "0.1", minFee: "0", maxFee: "0" } },
        EVM,
      ),
    ).toEqual({
      singleTierFeeRate: {
        feeRate: "100000000000000000",
        minFee: "0",
        maxFee: "0",
      },
    })
  })

  it("blank fields → 0 via orZero", () => {
    expect(encodeFeeMode({ fixedFee: "" }, EVM)).toEqual({ fixedFee: "0" })
    expect(
      encodeFeeMode(
        { singleTierFeeRate: { feeRate: "", minFee: "", maxFee: "" } },
        EVM,
      ),
    ).toEqual({
      singleTierFeeRate: { feeRate: "0", minFee: "0", maxFee: "0" },
    })
  })
})

describe("encodeFeeMode Solana — live set-fee wire bytes (1e9 scale)", () => {
  it("fixed → lamports (1e9)", () => {
    expect(encodeFeeMode({ fixedFee: "0.05" }, SOLANA)).toEqual({
      fixedFee: "50000000",
    })
  })

  it("single-tier proportion rate → 1e9 scale; min/max → lamports", () => {
    expect(
      encodeFeeMode(
        { singleTierFeeRate: { feeRate: "0.05", minFee: "1", maxFee: "10" } },
        SOLANA,
      ),
    ).toEqual({
      singleTierFeeRate: {
        feeRate: "50000000",
        minFee: "1000000000",
        maxFee: "10000000000",
      },
    })
  })

  it("truncates fractional digits beyond 9 (no rounding)", () => {
    expect(encodeFeeMode({ fixedFee: "1.1234567899" }, SOLANA)).toEqual({
      fixedFee: "1123456789",
    })
  })
})

describe("encodeFeeMode — unrecognised chain id throws", () => {
  it("rejects a chain id resolveChainKind cannot classify", () => {
    expect(() => encodeFeeMode({ fixedFee: "1" }, "not-a-chain")).toThrow(
      /unrecognised chainId/,
    )
  })
})

describe("formatBatchFeeConfig — display string + zero-bound dropping", () => {
  it("EVM fixed renders `amount SYMBOL`", () => {
    expect(
      formatBatchFeeConfig(
        { kind: "fixed", amount: 50000000000000000n },
        EVM,
        "ETH",
      ),
    ).toBe("0.05 ETH")
  })

  it("EVM single-tier drops both zero bounds → percent only", () => {
    expect(
      formatBatchFeeConfig(
        { kind: "single-tier", rate: 50000000000000000n, minFee: 0n, maxFee: 0n },
        EVM,
        "ETH",
      ),
    ).toBe("5%")
  })

  it("EVM single-tier keeps non-zero bounds with ` · ` joiner", () => {
    expect(
      formatBatchFeeConfig(
        {
          kind: "single-tier",
          rate: 50000000000000000n,
          minFee: 10000000000000000n,
          maxFee: 1000000000000000000n,
        },
        EVM,
        "ETH",
      ),
    ).toBe("5% · min 0.01 ETH · max 1 ETH")
  })

  it("Solana fixed renders lamports as SOL decimal", () => {
    expect(
      formatBatchFeeConfig({ kind: "fixed", amount: 50000000n }, SOLANA, "SOL"),
    ).toBe("0.05 SOL")
  })
})
