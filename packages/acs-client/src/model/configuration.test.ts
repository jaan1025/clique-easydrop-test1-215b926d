import { describe, expect, it } from "vitest"

import { configFixedStart } from "./configuration"
import type { StoredConfigurationRecord, LockHookStrategy, Strategy } from "./types/app-conf"

/**
 * Characterization for `configFixedStart` — the live-config fixed-start reader
 * used by the allocations/streams list. Walks every branch: nil config, no
 * strategies, non-lockHook strategies, lockHook without fixed start, fixed
 * start with empty/whitespace `startTime`, and the first-match-wins ordering.
 */

const lockHook = (cfg: Partial<LockHookStrategy["lockHookConfig"]>): LockHookStrategy => ({
  hook: "lockHook",
  proportion: "1",
  lockHookConfig: {
    useFixedStartTime: false,
    startTime: "",
    cliffValue: "0",
    cliffUnit: "days",
    durationValue: "0",
    durationUnit: "days",
    unlockInterval: "0",
    startUnlockPercentage: "0",
    cliffUnlockPercentage: "0",
    ...cfg,
  },
})

const config = (strategy: Strategy[]): StoredConfigurationRecord => ({
  strategy,
  fallbackIdx: "0",
})

describe("configFixedStart", () => {
  it("returns undefined for a nil config", () => {
    expect(configFixedStart(undefined)).toBeUndefined()
  })

  it("returns undefined when there are no strategies", () => {
    expect(configFixedStart(config([]))).toBeUndefined()
  })

  it("returns undefined when no strategy is a lockHook", () => {
    expect(configFixedStart(config([{ hook: "transferHook", proportion: "1" }]))).toBeUndefined()
  })

  it("returns undefined when the lockHook does NOT use a fixed start", () => {
    expect(
      configFixedStart(config([lockHook({ useFixedStartTime: false, startTime: "2025-01-01" })])),
    ).toBeUndefined()
  })

  it("returns the raw stored startTime for a fixed-start lockHook", () => {
    expect(
      configFixedStart(
        config([lockHook({ useFixedStartTime: true, startTime: "2025-01-01T00:00:00Z" })]),
      ),
    ).toBe("2025-01-01T00:00:00Z")
  })

  it("treats an empty / whitespace-only startTime as no fixed start", () => {
    expect(
      configFixedStart(config([lockHook({ useFixedStartTime: true, startTime: "" })])),
    ).toBeUndefined()
    expect(
      configFixedStart(config([lockHook({ useFixedStartTime: true, startTime: "   " })])),
    ).toBeUndefined()
  })

  it("trims surrounding whitespace from a present startTime", () => {
    expect(
      configFixedStart(
        config([lockHook({ useFixedStartTime: true, startTime: "  2025-06-22  " })]),
      ),
    ).toBe("2025-06-22")
  })

  it("returns the FIRST qualifying fixed-start lockHook, skipping earlier non-qualifiers", () => {
    const cfg = config([
      { hook: "transferHook", proportion: "1" },
      lockHook({ useFixedStartTime: false, startTime: "ignored" }),
      lockHook({ useFixedStartTime: true, startTime: "first" }),
      lockHook({ useFixedStartTime: true, startTime: "second" }),
    ])
    expect(configFixedStart(cfg)).toBe("first")
  })

  it("skips a fixed-start lockHook with empty startTime and keeps scanning", () => {
    const cfg = config([
      lockHook({ useFixedStartTime: true, startTime: "   " }),
      lockHook({ useFixedStartTime: true, startTime: "real" }),
    ])
    expect(configFixedStart(cfg)).toBe("real")
  })
})
