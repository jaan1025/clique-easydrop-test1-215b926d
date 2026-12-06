import { fromUnixSeconds, parseUtcDate, toUnixSeconds } from "@airdrop/shared/utils/date"
import { addUtcMonths, differenceInUtcCalendarMonths } from "@airdrop/shared/utils/duration"
import { calendarMonthDurationSeconds, durationToSeconds, intervalMonths } from "../intervals"
import { encodePieceDuration } from "../piece-duration"
import type { TimeUnit, UnlockInterval } from "../types"
import type { DurationModelInput, ResolvedDurations } from "./types"

/**
 * CALENDAR-month duration model: months/quarters/years walk real UTC calendar
 * months from `referenceUnixSeconds` (the vesting span is anchored at the cliff
 * END — reference + cliff — matching the on-chain build). Calendar unlock
 * intervals use mode-1; continuous/daily/weekly use mode-0. Continuous also
 * accepts calendar units for its duration, independently of the unlock cadence.
 * NOTE: only the Solana program executes mode-1; the EVM CliqueLock does not —
 * see the `reference_calendar_vs_fixed_span_lock` memory.
 */
export function resolveDurations(input: DurationModelInput): ResolvedDurations {
  const cliffSeconds = durationToSeconds({
    interval: input.interval,
    value: Number(input.cliffValue),
    unit: input.cliffUnit,
    referenceUnixSeconds: input.referenceUnixSeconds,
  })
  const vestingSeconds = durationToSeconds({
    interval: input.interval,
    value: Number(input.durationValue),
    unit: input.durationUnit,
    referenceUnixSeconds: input.referenceUnixSeconds + cliffSeconds,
  })
  return {
    cliffSeconds,
    vestingSeconds,
    pieceDuration: encodePieceDuration(input.interval),
  }
}

function calendarMonthsBetween(reference: bigint, seconds: bigint): number | null {
  const start = fromUnixSeconds(reference)
  const end = fromUnixSeconds(reference + seconds)
  const months = differenceInUtcCalendarMonths(end, start)
  return Number.isSafeInteger(months) &&
    months >= 0 &&
    calendarMonthDurationSeconds({ referenceUnixSeconds: reference, months }) === seconds
    ? months
    : null
}

function calendarDuration(months: number): { value: number; unit: TimeUnit } {
  if (months > 0 && months % 12 === 0) return { value: months / 12, unit: "years" }
  if (months > 0 && months % 3 === 0) return { value: months / 3, unit: "quarters" }
  return { value: months, unit: "months" }
}

/**
 * Restore exact month-based durations using the same UTC math as resolveDurations.
 * A null reference means a flexible start whose original month anchor was omitted.
 * Return null if no unique, interval-aligned pair reproduces both stored spans.
 */
export function restoreDurations(input: {
  cliffSeconds: bigint
  vestingSeconds: bigint
  interval: UnlockInterval
  referenceUnixSeconds: bigint | null
}) {
  const step = intervalMonths(input.interval)
  if (step === 0) return null
  const read = (reference: bigint) => {
    const cliff = calendarMonthsBetween(reference, input.cliffSeconds)
    const duration = calendarMonthsBetween(reference + input.cliffSeconds, input.vestingSeconds)
    if (cliff === null || duration === null || cliff % step !== 0 || duration % step !== 0)
      return null
    return { cliff, duration }
  }

  let result = input.referenceUnixSeconds === null ? null : read(input.referenceUnixSeconds)
  if (input.referenceUnixSeconds === null) {
    // Flexible presets were authored from the first of a UTC month, but omit
    // that reference. Gregorian month lengths repeat every 400 years. Accept
    // only a unique pair of month counts that reproduces BOTH stored spans.
    const cycleStart = parseUtcDate("2000-01-01T00:00:00Z")
    for (let month = 0; month < 400 * 12; month++) {
      const reference = BigInt(toUnixSeconds(addUtcMonths(cycleStart, month)))
      const candidate = read(reference)
      if (!candidate) continue
      if (result && (result.cliff !== candidate.cliff || result.duration !== candidate.duration))
        return null
      result = candidate
    }
  }
  if (!result) return null
  return {
    cliff: calendarDuration(result.cliff),
    duration: calendarDuration(result.duration),
  }
}
