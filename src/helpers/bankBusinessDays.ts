import { addDays } from './dateFormatting'

const PACIFIC_TIME_ZONE = 'America/Los_Angeles'
const PAYROLL_CUTOFF_HOUR_PACIFIC = 16
const PAYROLL_CUTOFF_MINUTE_PACIFIC = 20
const JUNETEENTH_FIRST_YEAR = 2021

const SUNDAY = 0
const MONDAY = 1
const THURSDAY = 4
const SATURDAY = 6

const JANUARY = 0
const FEBRUARY = 1
const MAY = 4
const JUNE = 5
const JULY = 6
const SEPTEMBER = 8
const OCTOBER = 9
const NOVEMBER = 10
const DECEMBER = 11

const pacificDateTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: PACIFIC_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
})

const getPacificDateTimeParts = (now: Date) => {
  const parts = pacificDateTimeFormat.formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find(part => part.type === type)?.value)

  return {
    year: read('year'),
    monthIndex: read('month') - 1,
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  }
}

const isSameCalendarDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

const nthWeekdayOfMonth = (year: number, monthIndex: number, weekday: number, n: number) => {
  const firstOfMonth = new Date(year, monthIndex, 1)
  const daysUntilWeekday = (weekday - firstOfMonth.getDay() + 7) % 7
  return new Date(year, monthIndex, 1 + daysUntilWeekday + (n - 1) * 7)
}

const lastWeekdayOfMonth = (year: number, monthIndex: number, weekday: number) => {
  const lastOfMonth = new Date(year, monthIndex + 1, 0)
  const daysSinceWeekday = (lastOfMonth.getDay() - weekday + 7) % 7
  return new Date(year, monthIndex, lastOfMonth.getDate() - daysSinceWeekday)
}

const observedFixedDateHoliday = (year: number, monthIndex: number, day: number) => {
  const holiday = new Date(year, monthIndex, day)
  return holiday.getDay() === SUNDAY ? new Date(year, monthIndex, day + 1) : holiday
}

const getBankHolidays = (year: number): Date[] => [
  observedFixedDateHoliday(year, JANUARY, 1),
  nthWeekdayOfMonth(year, JANUARY, MONDAY, 3),
  nthWeekdayOfMonth(year, FEBRUARY, MONDAY, 3),
  lastWeekdayOfMonth(year, MAY, MONDAY),
  ...(year >= JUNETEENTH_FIRST_YEAR ? [observedFixedDateHoliday(year, JUNE, 19)] : []),
  observedFixedDateHoliday(year, JULY, 4),
  nthWeekdayOfMonth(year, SEPTEMBER, MONDAY, 1),
  nthWeekdayOfMonth(year, OCTOBER, MONDAY, 2),
  observedFixedDateHoliday(year, NOVEMBER, 11),
  nthWeekdayOfMonth(year, NOVEMBER, THURSDAY, 4),
  observedFixedDateHoliday(year, DECEMBER, 25),
]

/**
 * Returns whether banks are closed for a Federal Reserve holiday on a date.
 *
 * @remarks
 * Mirrors the API's bank holiday calendar. A holiday that falls on a Sunday is observed the
 * following Monday. A holiday that falls on a Saturday stays on Saturday, so the Friday before
 * remains a business day.
 *
 * @param date - A calendar date, read from its local year, month, and day.
 * @returns `true` if `date` is an observed bank holiday.
 * @internal
 */
export const isBankHoliday = (date: Date): boolean =>
  getBankHolidays(date.getFullYear()).some(holiday => isSameCalendarDay(holiday, date))

/**
 * Returns whether a date is a bank business day: a weekday that is not a bank holiday.
 *
 * @param date - A calendar date, read from its local year, month, and day.
 * @returns `true` if banks are open on `date`.
 * @internal
 */
export const isBankBusinessDay = (date: Date): boolean => {
  const weekday = date.getDay()
  return weekday !== SATURDAY && weekday !== SUNDAY && !isBankHoliday(date)
}

/**
 * Returns today's calendar date in Pacific time, where the API evaluates payroll dates.
 *
 * @param now - The current instant. Defaults to the system clock.
 * @returns Local midnight on the Pacific calendar day of `now`.
 * @internal
 */
export const getPacificToday = (now: Date = new Date()): Date => {
  const { year, monthIndex, day } = getPacificDateTimeParts(now)
  return new Date(year, monthIndex, day)
}

/**
 * Returns the soonest payment date the API accepts for a direct deposit off-cycle payroll.
 *
 * @remarks
 * Mirrors the API's rule. Start from today in Pacific time, or tomorrow once the 4:20pm Pacific
 * payroll cutoff has passed. Move to the next bank business day if that day is not one. Then add
 * `paymentSpeedDays` bank business days, skipping weekends and bank holidays.
 *
 * @param paymentSpeedDays - The company's ACH lead time in business days.
 * @param now - The current instant. Defaults to the system clock.
 * @returns Local midnight on the soonest valid payment date.
 * @internal
 */
export const getSoonestDirectDepositCheckDate = (
  paymentSpeedDays: number,
  now: Date = new Date(),
): Date => {
  const { year, monthIndex, day, hour, minute } = getPacificDateTimeParts(now)
  const isPastCutoff =
    hour > PAYROLL_CUTOFF_HOUR_PACIFIC ||
    (hour === PAYROLL_CUTOFF_HOUR_PACIFIC && minute >= PAYROLL_CUTOFF_MINUTE_PACIFIC)

  let checkDate = new Date(year, monthIndex, isPastCutoff ? day + 1 : day)
  while (!isBankBusinessDay(checkDate)) {
    checkDate = addDays(checkDate, 1)
  }

  let businessDaysRemaining = paymentSpeedDays
  while (businessDaysRemaining > 0) {
    checkDate = addDays(checkDate, 1)
    if (isBankBusinessDay(checkDate)) {
      businessDaysRemaining--
    }
  }

  return checkDate
}
