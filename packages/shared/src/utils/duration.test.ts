import { describe, expect, it } from "vitest"
import {
  addUtcDuration,
  addUtcMonths,
  differenceInUtcCalendarMonths,
  startOfUtcMonth,
} from "./duration"

// All assertions compare absolute instants (toISOString / getTime), so they hold
// regardless of the runner's local timezone — a local-step regression would shift.

describe("addUtcMonths (clamped, UTC, zone-independent)", () => {
  const iso = (d: Date) => d.toISOString()

  it("plain month add preserves time-of-day", () => {
    expect(iso(addUtcMonths("2026-01-15T08:30:00Z", 1))).toBe("2026-02-15T08:30:00.000Z")
  })

  it("preserves UTC time across a daylight-saving transition", () => {
    expect(iso(addUtcMonths("2026-02-08T10:30:00Z", 1))).toBe("2026-03-08T10:30:00.000Z")
  })

  it("returns an ordinary Date without mutating the input", () => {
    const input = new Date("2026-01-31T08:30:45.123Z")
    const result = addUtcMonths(input, 1)

    expect(iso(result)).toBe("2026-02-28T08:30:45.123Z")
    expect(iso(input)).toBe("2026-01-31T08:30:45.123Z")
    expect(result.constructor).toBe(Date)
  })

  it("clamps Jan 31 + 1mo → Feb 28 (non-leap)", () => {
    expect(iso(addUtcMonths("2026-01-31T00:00:00Z", 1))).toBe("2026-02-28T00:00:00.000Z")
  })

  it("clamps Jan 31 + 1mo → Feb 29 (leap year)", () => {
    expect(iso(addUtcMonths("2028-01-31T00:00:00Z", 1))).toBe("2028-02-29T00:00:00.000Z")
  })

  it("rolls over the year and accepts negative months", () => {
    expect(iso(addUtcMonths("2026-11-10T00:00:00Z", 3))).toBe("2027-02-10T00:00:00.000Z")
    expect(iso(addUtcMonths("2026-01-10T00:00:00Z", -2))).toBe("2025-11-10T00:00:00.000Z")
  })

  it("invalid → Invalid Date", () => {
    expect(Number.isNaN(addUtcMonths("nope", 1).getTime())).toBe(true)
  })
})

describe("addUtcDuration (per-unit, UTC)", () => {
  const iso = (d: Date) => d.toISOString()
  const START = "2026-03-15T00:00:00Z"

  it.each([
    [1, "days", "2026-03-08T10:30:00.000Z"],
    [0.5, "days", "2026-03-07T22:30:00.000Z"],
    [-0.5, "days", "2026-03-06T22:30:00.000Z"],
    [0.5, "weeks", "2026-03-10T22:30:00.000Z"],
  ] as const)("keeps %s %s exact across DST", (value, unit, expected) => {
    const result = addUtcDuration("2026-03-07 10:30:00 UTC", value, unit)
    expect(iso(result)).toBe(expected)
    expect(result.constructor).toBe(Date)
  })

  it.each([
    ["2026-01-31T10:30:00Z", "quarters", "2026-04-30T10:30:00.000Z"],
    ["2024-02-29T10:30:00Z", "years", "2025-02-28T10:30:00.000Z"],
  ] as const)("clamps %s plus one %s", (start, unit, expected) => {
    expect(iso(addUtcDuration(start, 1, unit))).toBe(expected)
  })

  it("days = exact fixed span", () => {
    expect(iso(addUtcDuration(START, 12, "days"))).toBe("2026-03-27T00:00:00.000Z")
  })

  it("weeks = exact fixed span", () => {
    expect(iso(addUtcDuration(START, 2, "weeks"))).toBe("2026-03-29T00:00:00.000Z")
  })

  it("months = calendar step", () => {
    expect(iso(addUtcDuration(START, 1, "months"))).toBe("2026-04-15T00:00:00.000Z")
  })

  it("quarters = +3 calendar months", () => {
    expect(iso(addUtcDuration(START, 1, "quarters"))).toBe("2026-06-15T00:00:00.000Z")
  })

  it("years = +12 calendar months", () => {
    expect(iso(addUtcDuration(START, 1, "years"))).toBe("2027-03-15T00:00:00.000Z")
  })

  it("accepts a unix-seconds input", () => {
    expect(addUtcDuration(1_782_743_397, 1, "days").getTime()).toBe(1_782_743_397_000 + 86_400_000)
  })
})

describe("UTC calendar boundaries", () => {
  it("locates the UTC month even when the local date is in the previous month", () => {
    const input = new Date("2026-03-01T00:30:45.123Z")
    const result = startOfUtcMonth(input)
    expect(result.toISOString()).toBe("2026-03-01T00:00:00.000Z")
    expect(input.toISOString()).toBe("2026-03-01T00:30:45.123Z")
    expect(result.constructor).toBe(Date)
  })

  it("counts UTC month boundaries without requiring a full elapsed month", () => {
    const earlier = "2025-12-31T23:59:59Z"
    const later = "2026-01-01T00:00:00Z"
    expect(differenceInUtcCalendarMonths(later, earlier)).toBe(1)
    expect(differenceInUtcCalendarMonths(earlier, later)).toBe(-1)
    expect(differenceInUtcCalendarMonths("2026-01-31T23:59:59Z", later)).toBe(0)
  })
})
