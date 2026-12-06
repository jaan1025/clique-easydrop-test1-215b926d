import { isAddress, isAddressEqual, zeroAddress } from "viem"
import { type ChainKind, type StoredConfigurationRecord } from "@airdrop/acs-client/model"
import { pieceDurationToInterval } from "./piece-duration"
import type { NormalizedPreset } from "../distributor/preset"
import type { Schedule } from "./types"

/**
 * PURE mapper: a deployed on-chain `NormalizedPreset` (+ the off-chain
 * `StoredConfigurationRecord` for code/name/description) → the kernel `Schedule` the
 * `@airdrop/components` schedule widgets render. The kernel `deriveSchedule` takes a
 * FORM `ScheduleInput`, so this on-chain-preset → `Schedule` projection is the
 * complementary read-path seam. The ONE canonical copy, shared by the portal's
 * `useBatchSchedule` and the console's `useSchedule` (deduped from the portal-
 * local original — analysis: unify schedule panel). No fetch.
 *
 * When the preset is NOT deployed (EVM's `startTime` sentinel is zero, or no
 * decoded preset exists) we return an empty/zero schedule rather than the
 * off-chain `StoredConfigurationRecord` "draft", matching legacy (which reads
 * on-chain only — the off-chain record may carry stale form defaults).
 */
export function presetToSchedule(input: {
  code: string
  config: Pick<StoredConfigurationRecord, "displayName" | "description">
  chainKind: ChainKind
  onChainPreset: NormalizedPreset | null
}): Schedule {
  const { code, config, onChainPreset } = input
  const isDeployed = isPresetDeployed(onChainPreset)

  if (isDeployed && onChainPreset) {
    const decoded = pieceDurationToInterval(onChainPreset.pieceDuration)
    // The form vocabulary is limited; read-side labels and curves use raw
    // pieceDuration even when it has no matching editor option.
    const interval = decoded.ok ? decoded.interval : "continuous"
    return {
      code,
      displayName: config.displayName ?? code,
      description: config.description,
      interval,
      cliffSeconds: onChainPreset.cliffSeconds,
      vestingSeconds: onChainPreset.vestingSeconds,
      startUnlockPercent: onChainPreset.startUnlockPercent,
      cliffUnlockPercent: onChainPreset.cliffUnlockPercent,
      isFixedStart: onChainPreset.isFixedStart,
      startTimeUnix: onChainPreset.isFixedStart ? onChainPreset.startTimeUnix : null,
      pieceDuration: onChainPreset.pieceDuration,
    }
  }

  return {
    code,
    displayName: config.displayName ?? code,
    description: config.description,
    interval: "continuous",
    cliffSeconds: 0n,
    vestingSeconds: 0n,
    startUnlockPercent: 0,
    cliffUnlockPercent: 0,
    isFixedStart: false,
    startTimeUnix: null,
    pieceDuration: 0n,
  }
}

/**
 * The deployed on-chain lock/program address for a preset, or `null` when the
 * lock itself has not been created (EVM zero/invalid address, or no preset).
 * The lock is a deployment artifact — NOT part of the kernel `Schedule`
 * template — so the schedule widgets take it as a separate prop. Both the portal's
 * `useBatchSchedule` and the console's `useSchedule` source the panel's
 * `lockContract` from here.
 */
export function presetLockAddress(
  onChainPreset: NormalizedPreset | null | undefined,
  chainKind: ChainKind,
): string | null {
  const lock = onChainPreset?.lock ?? null
  if (!lock) return null
  if (chainKind === "evm") {
    if (!isAddress(lock)) return null
    return isAddressEqual(lock, zeroAddress) ? null : lock
  }
  return lock
}

/**
 * Whether a stream preset is registered on-chain. EVM's mapping getter returns
 * an all-zero tuple for a missing entry and the contract uses `startTime == 0`
 * as its not-found sentinel. `lock == zeroAddress` is independent: it means the
 * per-stream lock will be created on first claim, not that the preset is absent.
 * A decoded Solana preset already proves that its PDA exists.
 */
export function isPresetDeployed(onChainPreset: NormalizedPreset | null | undefined): boolean {
  if (!onChainPreset) return false
  return onChainPreset.chainKind === "evm" ? onChainPreset.startTimeUnix !== 0n : true
}
