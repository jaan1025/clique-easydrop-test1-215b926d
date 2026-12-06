import {
  addMilliseconds,
  addMonths,
  addQuarters,
  addYears,
  differenceInCalendarMonths,
  startOfMonth,
} from "date-fns"
import { daysInWeek, millisecondsInDay } from "date-fns/constants"
import { utc } from "@date-fns/utc"
import { parseUtcDate, type TimeInput } from "./date"

/**
 * UTC calendar arithmetic — advancing an instant by a schedule duration. Kept
 * apart from `date.ts` (which owns parse/format/conversion): this is the
 * calendar arithmetic concern. Calendar stepping uses date-fns with a UTC context;
 * exact spans use date-fns millisecond arithmetic, independent of the viewer's zone,
 * matching the UTC display + the UTC-anchored protocol calendar math.
 */

/** Calendar / exact time unit (structurally matches the schedule `TimeUnit`). */
export type CalendarUnit = "days" | "weeks" | "months" | "quarters" | "years"

/** Add whole calendar months in UTC, clamping the day to the target month's
 *  length (Jan 31 + 1mo → Feb 28/29), preserving time-of-day.
 *  Invalid → Invalid Date. */
export function addUtcMonths(input: TimeInput, months: number): Date {
  const result = addMonths(parseUtcDate(input), months, { in: utc })
  // Keep UTCDate's overridden local getters inside the calculation boundary.
  return new Date(result.getTime())
}

export function startOfUtcMonth(input: TimeInput): Date {
  return new Date(startOfMonth(parseUtcDate(input), { in: utc }).getTime())
}

/** Signed month-boundary count, not elapsed whole months or an inverse of addUtcMonths. */
export function differenceInUtcCalendarMonths(later: TimeInput, earlier: TimeInput): number {
  return differenceInCalendarMonths(parseUtcDate(later), parseUtcDate(earlier), { in: utc })
}

/** Advance an instant by `value` of `unit`, in UTC. Calendar units (months /
 *  quarters / years) step by whole months (clamped); day / week are exact fixed
 *  spans. Zone-independent. Invalid → Invalid Date. */
export function addUtcDuration(input: TimeInput, value: number, unit: CalendarUnit): Date {
  const start = parseUtcDate(input)
  if (Number.isNaN(start.getTime())) return start
  switch (unit) {
    case "days":
      // addDays/addWeeks truncate fractional days; these spans must retain them.
      return new Date(addMilliseconds(start, value * millisecondsInDay).getTime())
    case "weeks":
      return new Date(addMilliseconds(start, value * daysInWeek * millisecondsInDay).getTime())
    case "months":
      return addUtcMonths(start, value)
    case "quarters":
      return new Date(addQuarters(start, value, { in: utc }).getTime())
    case "years":
      return new Date(addYears(start, value, { in: utc }).getTime())
  }
}
