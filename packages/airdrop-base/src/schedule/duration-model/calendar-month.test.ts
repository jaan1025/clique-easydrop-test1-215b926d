import { describe, expect, it, vi } from "vitest"
import { fixedSpanSeconds } from "../intervals"
import { resolveDurations, restoreDurations } from "./calendar-month"
import type { DurationModelInput } from "./types"

// Jan 1 2026 00:00 UTC — same REF the intervals/seconds.test.ts golden uses.
const REF = BigInt(Date.UTC(2026, 0, 1) / 1000)

const base: DurationModelInput = {
  cliffValue: 0,
  cliffUnit: "months",
  durationValue: 6,
  durationUnit: "months",
  interval: "monthly",
  referenceUnixSeconds: REF,
}

describe("calendar-month resolveDurations (mode-1, UTC calendar)", () => {
  it.each([
    { start: "2026-01-31", interval: "monthly", cliffValue: 0, durationValue: 1, cliff: "2026-01-31", end: "2026-02-28" },
    { start: "2028-01-31", interval: "monthly", cliffValue: 0, durationValue: 1, cliff: "2028-01-31", end: "2028-02-29" },
    { start: "2026-01-31", interval: "monthly", cliffValue: 1, durationValue: 1, cliff: "2026-02-28", end: "2026-03-28" },
    { start: "2026-01-31", interval: "quarterly", cliffValue: 3, durationValue: 3, cliff: "2026-04-30", end: "2026-07-30" },
    { start: "2024-02-29", interval: "yearly", cliffValue: 12, durationValue: 12, cliff: "2025-02-28", end: "2026-02-28" },
  ] as const)(
    "matches Solana month-end boundaries from $start ($interval, cliff $cliffValue)",
    ({ start, interval, cliffValue, durationValue, cliff, end }) => {
      const timestamp = (date: string) => BigInt(Date.parse(`${date}T10:30:00Z`) / 1000)
      const input = { ...base, interval, cliffValue, durationValue, referenceUnixSeconds: timestamp(start) }
      const expected = {
        cliffSeconds: timestamp(cliff) - timestamp(start),
        vestingSeconds: timestamp(end) - timestamp(cliff),
      }
      expect(resolveDurations(input)).toMatchObject(expected)
      const restored = restoreDurations({ ...input, ...expected })
      expect(restored).not.toBeNull()
      expect(resolveDurations({
        ...input,
        cliffValue: restored!.cliff.value,
        cliffUnit: restored!.cliff.unit,
        durationValue: restored!.duration.value,
        durationUnit: restored!.duration.unit,
      })).toMatchObject(expected)
    },
  )

  it("monthly 6mo from Jan-1 = 181 real calendar days; piece = mode-1", () => {
    expect(resolveDurations(base)).toEqual({
      cliffSeconds: 0n,
      vestingSeconds: 15_638_400n, // Jan→Jul = 181 days (calendar, not 180)
      pieceDuration: (1n << 64n) | 1n, // mode-1, 1 month
    })
  })

  it("vesting anchors at the CLIFF END (reference + cliff), like the on-chain build", () => {
    // cliff 6mo (Jan→Jul = 15_638_400), then vesting 6mo from Jul-1 = 184 days.
    const r = resolveDurations({ ...base, cliffValue: 6, durationValue: 6 })
    expect(r.cliffSeconds).toBe(15_638_400n)
    expect(r.vestingSeconds).toBe(15_897_600n) // Jul→Jan = 184 days
  })

  it("non-calendar interval → mode-0 piece + fixed unit seconds", () => {
    const r = resolveDurations({
      ...base,
      interval: "daily",
      durationValue: 30,
      durationUnit: "days",
    })
    expect(r.vestingSeconds).toBe(2_592_000n) // 30 × 86400
    expect(r.pieceDuration).toBe(86_400n) // daily mode-0
  })

  it("continuous anchors calendar vesting at the end of the calendar cliff", () => {
    expect(
      resolveDurations({
        ...base,
        interval: "continuous",
        cliffValue: 1,
        durationValue: 1,
      }),
    ).toEqual({
      cliffSeconds: 31n * 86_400n,
      vestingSeconds: 28n * 86_400n,
      pieceDuration: 0n,
    })
  })

  it("continuous can mix a day-based cliff with calendar vesting across a leap day", () => {
    expect(
      resolveDurations({
        ...base,
        interval: "continuous",
        cliffValue: 31,
        cliffUnit: "days",
        durationValue: 1,
        referenceUnixSeconds: BigInt(Date.UTC(2024, 0, 1) / 1000),
      }),
    ).toEqual({
      cliffSeconds: 31n * 86_400n,
      vestingSeconds: 29n * 86_400n,
      pieceDuration: 0n,
    })
  })
})

describe("calendar-month restoreDurations", () => {
  it("rejects the old Jan31-to-Mar3 overflow instead of treating it as one month", () => {
    expect(restoreDurations({
      interval: "monthly",
      referenceUnixSeconds: BigInt(Date.UTC(2026, 0, 31) / 1000),
      cliffSeconds: 0n,
      vestingSeconds: 31n * 86_400n,
    })).toBeNull()
  })

  it.each([
    ["2026-01-01", "monthly", 0],
    ["2026-01-31", "monthly", 1],
    ["2024-02-29", "quarterly", 3],
    ["2100-02-01", "yearly", 12],
  ] as const)(
    "exactly restores calendar years from %s with a %s interval",
    (date, interval, cliffMonths) => {
      const input = {
        ...base,
        referenceUnixSeconds: BigInt(Date.parse(`${date}T00:00:00Z`) / 1000),
        interval,
        cliffValue: cliffMonths,
        durationValue: 4,
        durationUnit: "years" as const,
      }
      const durations = resolveDurations(input)
      const restored = restoreDurations({ ...input, ...durations })
      expect(restored?.duration).toEqual({ value: 4, unit: "years" })
      expect(
        resolveDurations({
          ...input,
          cliffValue: restored!.cliff.value,
          cliffUnit: restored!.cliff.unit,
          durationValue: restored!.duration.value,
          durationUnit: restored!.duration.unit,
        }),
      ).toEqual(durations)
    },
  )

  it.each(["2026-01-01", "2028-02-01", "2096-03-01"])(
    "restores flexible calendar durations without using today's date (%s)",
    (date) => {
      const input = {
        ...base,
        referenceUnixSeconds: BigInt(Date.parse(`${date}T00:00:00Z`) / 1000),
        cliffValue: 1,
        durationValue: 4,
        durationUnit: "years" as const,
      }
      const durations = resolveDurations(input)
      vi.useFakeTimers()
      vi.setSystemTime(new Date("2040-12-15T00:00:00Z"))
      try {
        const restored = restoreDurations({ ...input, ...durations, referenceUnixSeconds: null })
        expect(restored).toEqual({
          cliff: { value: 1, unit: "months" },
          duration: { value: 4, unit: "years" },
        })
        expect(
          resolveDurations({
            ...input,
            cliffValue: restored!.cliff.value,
            cliffUnit: restored!.cliff.unit,
            durationValue: restored!.duration.value,
            durationUnit: restored!.duration.unit,
          }),
        ).toEqual(durations)
      } finally {
        vi.useRealTimers()
      }
    },
  )

  it.each([REF, null])(
    "rejects non-calendar spans without rounding (reference: %s)",
    (referenceUnixSeconds) => {
      expect(
        restoreDurations({
          interval: "monthly",
          cliffSeconds: 0n,
          vestingSeconds: fixedSpanSeconds(45, "days"),
          referenceUnixSeconds,
        }),
      ).toBeNull()
    },
  )

  it("requires one reference to explain both flexible cliff and vesting spans", () => {
    // Each 28-day span can be February, but they cannot be consecutive months.
    expect(
      restoreDurations({
        interval: "monthly",
        cliffSeconds: fixedSpanSeconds(28, "days"),
        vestingSeconds: fixedSpanSeconds(28, "days"),
        referenceUnixSeconds: null,
      }),
    ).toBeNull()
  })
})
