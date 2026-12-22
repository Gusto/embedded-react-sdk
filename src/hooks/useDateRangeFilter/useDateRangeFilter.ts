import { useRef, useState } from 'react'
import { formatDateToStringDate } from '@/helpers/dateFormatting'

const MAX_RANGE_MONTHS = 12

interface UseDateRangeFilterOptions {
  onFilterChange?: () => void
  initialStartDate?: Date | null
  initialEndDate?: Date | null
  /** Latest date the end date may be set to, applied on top of the 12 month span cap. */
  latestAllowedEndDate?: Date
}

/**
 * `YYYY-MM-DD` query parameters produced by {@link UseDateRangeFilterResult.getApiDateParams}.
 *
 * @remarks
 * Each key is present only when the matching endpoint of the range is set, so the object can be
 * spread directly into a list request without sending empty values.
 *
 * @public
 */
export interface DateRangeApiParams {
  /** Inclusive start of the range as a `YYYY-MM-DD` string; omitted when no start date is set. */
  startDate?: string
  /** Inclusive end of the range as a `YYYY-MM-DD` string; omitted when no end date is set. */
  endDate?: string
}

/**
 * A start/end date range filter: the current dates, change handlers, and helpers for
 * date-picker bounds and API query params.
 *
 * @remarks
 * Returned on hooks that expose a date filter, such as
 * {@link usePayrollList | usePayrollList}'s `dateRangeFilter`. Wire the handlers to your own
 * date inputs and spread `getApiDateParams()` into requests. The span between the two dates is
 * capped at 12 months, which `getMaxEndDate` and `getMinStartDate` express as picker bounds. A date
 * set outside those bounds is clamped: the end date is pulled back to the latest allowed end date,
 * so `startDate`, `endDate`, and `getApiDateParams()` always describe an in-range span.
 *
 * @public
 */
export interface UseDateRangeFilterResult {
  /** Inclusive start of the selected range, or `null` when unset. Never after `endDate`. */
  startDate: Date | null
  /** Inclusive end of the selected range, clamped to the allowed span, or `null` when unset. */
  endDate: Date | null
  /** True when the current dates differ from the initial dates the filter was seeded with. */
  isModified: boolean
  /** Sets the start date, or clears it when passed `null`. */
  handleStartDateChange: (date: Date | null) => void
  /** Sets the end date, or clears it when passed `null`. */
  handleEndDateChange: (date: Date | null) => void
  /** Returns both dates to the initial values the filter was seeded with. */
  handleClearFilter: () => void
  /** Returns the set dates as `YYYY-MM-DD` request params — see {@link DateRangeApiParams}. */
  getApiDateParams: () => DateRangeApiParams
  /**
   * Latest date the end date may be set to, or `undefined` when unbounded.
   *
   * @param startDate - Start date to measure the 12 month span from. Defaults to the current
   * `startDate`; pass `null` to get only the fixed latest allowed end date.
   */
  getMaxEndDate: (startDate?: Date | null) => Date | undefined
  /**
   * Earliest date the start date may be set to, or `undefined` when unbounded.
   *
   * @param endDate - End date to measure the 12 month span back from. Defaults to the current
   * `endDate`.
   */
  getMinStartDate: (endDate?: Date | null) => Date | undefined
  /** Start date the filter was seeded with, which `handleClearFilter` restores. */
  defaultStartDate: Date | null
  /** End date the filter was seeded with, which `handleClearFilter` restores. */
  defaultEndDate: Date | null
}

const toISODateString = (date: Date): string => formatDateToStringDate(date) ?? ''

const addMonths = (date: Date, months: number): Date => {
  const result = new Date(date)
  result.setMonth(result.getMonth() + months)
  return result
}

const earlierOf = (first: Date, second: Date): Date => (first < second ? first : second)

const getEndDateLimit = (startDate: Date | null, latestAllowedEndDate?: Date): Date | undefined => {
  if (!startDate) return latestAllowedEndDate
  const spanLimit = addMonths(startDate, MAX_RANGE_MONTHS)
  return latestAllowedEndDate ? earlierOf(spanLimit, latestAllowedEndDate) : spanLimit
}

const clampRange = (
  start: Date | null,
  end: Date | null,
  latestAllowedEndDate?: Date,
): { start: Date | null; end: Date | null } => {
  const endLimit = getEndDateLimit(start, latestAllowedEndDate)
  const clampedEnd = end && endLimit ? earlierOf(end, endLimit) : end
  const clampedStart = start && clampedEnd ? earlierOf(start, clampedEnd) : start
  return { start: clampedStart, end: clampedEnd }
}

/**
 * Manages a start/end date range filter as a single source of truth, capping the span at 12 months.
 *
 * @remarks
 * Seed the hook with `initialStartDate` / `initialEndDate` to render a default range on load;
 * `handleClearFilter` returns to those initial values (not `null`). `getMaxEndDate` and
 * `getMinStartDate` return bounds for date pickers that keep the selected range within
 * 12 months of the opposite endpoint; pass `latestAllowedEndDate` to also prevent end dates after
 * a fixed date. Dates set past those bounds, such as a date typed into a picker field, are clamped
 * so the end date never exceeds the span limit or `latestAllowedEndDate`, and the start date never
 * falls after the end date. `getApiDateParams` returns only the dates that are set, formatted as
 * `YYYY-MM-DD` strings for API requests.
 *
 * @param options - Optional configuration; `onFilterChange` fires after any filter mutation.
 * @returns The current filter state and handlers — see {@link UseDateRangeFilterResult}.
 * @internal
 */
export function useDateRangeFilter(options?: UseDateRangeFilterOptions): UseDateRangeFilterResult {
  const {
    onFilterChange,
    initialStartDate = null,
    initialEndDate = null,
    latestAllowedEndDate,
  } = options ?? {}

  const initialRef = useRef<{ start: Date | null; end: Date | null }>({
    start: initialStartDate,
    end: initialEndDate,
  })

  const [selectedStartDate, setStartDate] = useState<Date | null>(initialRef.current.start)
  const [selectedEndDate, setEndDate] = useState<Date | null>(initialRef.current.end)

  const isModified =
    selectedStartDate !== initialRef.current.start || selectedEndDate !== initialRef.current.end

  const { start: startDate, end: endDate } = clampRange(
    selectedStartDate,
    selectedEndDate,
    latestAllowedEndDate,
  )

  const handleStartDateChange = (date: Date | null) => {
    setStartDate(date)
    onFilterChange?.()
  }

  const handleEndDateChange = (date: Date | null) => {
    setEndDate(date)
    onFilterChange?.()
  }

  const handleClearFilter = () => {
    setStartDate(initialRef.current.start)
    setEndDate(initialRef.current.end)
    onFilterChange?.()
  }

  const getApiDateParams = (): DateRangeApiParams => {
    const params: DateRangeApiParams = {}
    if (startDate) {
      params.startDate = toISODateString(startDate)
    }
    if (endDate) {
      params.endDate = toISODateString(endDate)
    }
    return params
  }

  const getMaxEndDate = (fromStartDate: Date | null = startDate): Date | undefined =>
    getEndDateLimit(fromStartDate, latestAllowedEndDate)

  const getMinStartDate = (fromEndDate: Date | null = endDate): Date | undefined => {
    if (!fromEndDate) return undefined
    return addMonths(fromEndDate, -MAX_RANGE_MONTHS)
  }

  return {
    startDate,
    endDate,
    isModified,
    handleStartDateChange,
    handleEndDateChange,
    handleClearFilter,
    getApiDateParams,
    getMaxEndDate,
    getMinStartDate,
    defaultStartDate: initialRef.current.start,
    defaultEndDate: initialRef.current.end,
  }
}
