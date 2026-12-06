import { describe, expect, it } from "vitest"
import { zeroAddress } from "viem"
import type { StoredConfigurationRecord } from "@airdrop/acs-client/model"
import { encodePieceDuration } from "./piece-duration"
import type { NormalizedPreset } from "../distributor/preset"
import { presetToSchedule, presetLockAddress } from "./from-preset"

const config: StoredConfigurationRecord = {
  displayName: "Team",
  description: "Team vesting",
} as StoredConfigurationRecord

const deployedEvmPreset: NormalizedPreset = {
  chainKind: "evm",
  cliffSeconds: 100n,
  vestingSeconds: 200n,
  pieceDuration: encodePieceDuration("daily"),
  startUnlockPercent: 10,
  cliffUnlockPercent: 20,
  startTimeUnix: 1700000000n,
  isFixedStart: true,
  lock: "0x1111111111111111111111111111111111111111",
}

describe("presetToSchedule", () => {
  it("maps a deployed EVM preset onto the kernel Schedule", () => {
    const s = presetToSchedule({
      code: "abc123",
      config,
      chainKind: "evm",
      onChainPreset: deployedEvmPreset,
    })
    expect(s).toMatchObject({
      code: "abc123",
      displayName: "Team",
      interval: "daily",
      cliffSeconds: 100n,
      vestingSeconds: 200n,
      startUnlockPercent: 10,
      cliffUnlockPercent: 20,
      isFixedStart: true,
      startTimeUnix: 1700000000n,
    })
  })

  it("uses the EVM start-time sentinel instead of lock creation to detect a preset", () => {
    const registered = presetToSchedule({
      code: "abc123",
      config,
      chainKind: "evm",
      onChainPreset: { ...deployedEvmPreset, lock: zeroAddress },
    })
    expect(registered).toMatchObject({
      cliffSeconds: 100n,
      vestingSeconds: 200n,
      interval: "daily",
      startTimeUnix: 1700000000n,
    })

    const missing = presetToSchedule({
      code: "abc123",
      config,
      chainKind: "evm",
      onChainPreset: {
        ...deployedEvmPreset,
        startTimeUnix: 0n,
        lock: zeroAddress,
      },
    })
    expect(missing).toMatchObject({
      cliffSeconds: 0n,
      vestingSeconds: 0n,
      interval: "continuous",
      startTimeUnix: null,
    })
  })

  it("returns an empty schedule when there is no preset", () => {
    const s = presetToSchedule({
      code: "abc123",
      config,
      chainKind: "evm",
      onChainPreset: null,
    })
    expect(s.displayName).toBe("Team")
    expect(s.vestingSeconds).toBe(0n)
  })

  it("treats a decoded Solana preset as deployed", () => {
    const s = presetToSchedule({
      code: "x",
      config,
      chainKind: "solana",
      onChainPreset: {
        ...deployedEvmPreset,
        chainKind: "solana",
        startTimeUnix: 0n,
        lock: "SoLaNaProgram111",
      },
    })
    expect(s.cliffSeconds).toBe(100n)
  })
})

describe("presetLockAddress", () => {
  it("returns the deployed EVM lock address", () => {
    expect(presetLockAddress(deployedEvmPreset, "evm")).toBe(deployedEvmPreset.lock)
  })

  it("returns null for the EVM zero address", () => {
    expect(presetLockAddress({ ...deployedEvmPreset, lock: zeroAddress }, "evm")).toBeNull()
  })

  it("returns null when there is no preset", () => {
    expect(presetLockAddress(null, "evm")).toBeNull()
    expect(presetLockAddress(undefined, "evm")).toBeNull()
  })

  it("returns any non-empty Solana lock", () => {
    expect(
      presetLockAddress(
        { ...deployedEvmPreset, chainKind: "solana", lock: "SoLaNaProgram111" },
        "solana",
      ),
    ).toBe("SoLaNaProgram111")
  })
})
