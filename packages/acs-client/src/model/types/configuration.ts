export interface ConfigurationLockPreset {
  startTime: string
  cliffDuration: string
  vestingDuration: string
  startUnlockPercentage: string
  cliffUnlockPercentage: string
  pieceDuration: string
  isFixedStart: boolean
  lock: string
}

export interface ConfigurationPenaltyConfig {
  beginTime: string
  endTime: string
  startPenalty?: string
  endPenalty?: string
}

export type ConfigurationRecordStrategy =
  | { hook: "transferHook" | "lockHook" | "linearPenaltyHook"; proportion: string }
  | { hook: "customHook"; proportion: string; customAddress: string }

/** Canonical ACS configuration record. Numeric fields use the chain's units. */
export interface ConfigurationRecord {
  displayName: string
  description?: string
  strategy: ConfigurationRecordStrategy[]
  fallbackIdx: string
  lockPreset?: ConfigurationLockPreset
  penaltyConfig?: ConfigurationPenaltyConfig
}

export interface ConfigurationTransaction {
  operation: "setHooks" | "setLockPreset" | "setPenaltyConfig"
  txHash: string
}
