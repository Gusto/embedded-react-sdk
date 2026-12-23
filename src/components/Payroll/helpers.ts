import type { Employee } from '@gusto/embedded-api/models/components/employee'
import {
  type PayrollShowFixedCompensations,
  OffCycleReasonType,
} from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type {
  FixedCompensations,
  Reimbursements as Reimbursement,
} from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { PayrollUpdateReimbursements } from '@gusto/embedded-api/models/components/payrollupdate'
import type { PayrollFixedCompensationTypesType } from '@gusto/embedded-api/models/components/payrollfixedcompensationtypestype'
import { useCallback } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { PayScheduleShow as PayScheduleObject } from '@gusto/embedded-api/models/components/payschedulelistitem'
import type { Compensation, MinimumWages } from '@gusto/embedded-api/models/components/compensation'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { Payroll, PayrollShow } from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type { PayrollType } from './PayrollList/types'
import { PayrollCategory, isOffCyclePayroll } from './payrollTypes'
import { formatPayRate } from '@/helpers/formattedStrings'
import { useLocale } from '@/contexts/LocaleProvider/useLocale'
import { FlsaStatus, HOURS_COMPENSATION_NAMES, PAYROLL_PROCESSING_STATUS } from '@/shared/constants'
import { MS_PER_HOUR, normalizeToDate } from '@/helpers/dateFormatting'
import { SDKInternalError } from '@/types/sdkError'
import type { useDateFormatter } from '@/hooks/useDateFormatter'
const REGULAR_HOURS_NAME = 'regular hours'

/**
 * The compensation fields the payroll math helpers operate on.
 *
 * @remarks
 * These helpers run over both compensation representations the API returns: the
 * prepared (base) shape used when editing a payroll and the calculated (show)
 * shape rendered after calculation. The two are interchangeable for every field
 * read here and differ only on `deductions`, which no helper touches. Omitting
 * `deductions` lets a single input type accept either shape without a cast.
 *
 * @internal
 */
type EmployeeCompensationInput = Omit<PayrollEmployeeCompensationsType, 'deductions'>

// Utility to get the primary job from an employee
const getPrimaryJob = (employee: Employee) => {
  return employee.jobs?.find(job => job.primary) || employee.jobs?.[0] || null
}

const roundToSixDecimals = (value: number): number => {
  return Math.round(value * 1_000_000) / 1_000_000
}

const roundToTwoDecimals = (value: number): number => {
  return Math.round(value * 100) / 100
}

const isRegularHours = (compensationName: string): boolean => {
  return compensationName.toLowerCase() === REGULAR_HOURS_NAME
}

const PAY_PERIOD_HOURS_MAPPINGS: Record<string, number> = {
  Daily: 8.0,
  'Every week': 40.0,
  'Every other week': 80.0,
  'Twice per month': 86.666667,
  Monthly: 173.333333,
  Quarterly: 520.0,
  Semiannually: 1040.0,
  Annually: 2080.0,
}

/**
 * Formats an employee's primary-job pay rate into a localized display string.
 *
 * @remarks
 * Returns `null` when the employee has no jobs, the primary job has no compensations, or the rate is missing
 * or zero.
 *
 * @param args - The employee, translation function, and locale to format against.
 * @returns The formatted pay-rate string, or `null` when no usable rate is available.
 * @internal
 */
export const formatEmployeePayRate = ({
  employee,
  t,
  locale = 'en-US',
}: {
  employee?: Employee
  t: TFunction
  locale?: string
}) => {
  if (!employee?.jobs) {
    return null
  }

  const primaryJob = getPrimaryJob(employee)
  if (!primaryJob?.compensations) {
    return null
  }

  const jobCompensation = primaryJob.compensations[0]
  if (!jobCompensation) {
    return null
  }
  if (!jobCompensation.rate || parseFloat(jobCompensation.rate) === 0) {
    return null
  }

  const rate = parseFloat(jobCompensation.rate)
  const paymentUnit = jobCompensation.paymentUnit || 'Hour'

  return formatPayRate({ rate, paymentUnit, t, locale })
}

/**
 * Returns a memoized formatter that produces a localized pay-rate string from an employee's primary job.
 *
 * @returns A callback that takes an `Employee` and returns the formatted pay-rate string, or `null` when the
 *   employee has no usable primary-job compensation.
 * @internal
 */
export const useFormatEmployeePayRate = () => {
  const { t } = useTranslation('common')
  const { locale } = useLocale()

  return useCallback(
    (employee?: Employee) => {
      return formatEmployeePayRate({ employee, t, locale })
    },
    [t, locale],
  )
}

/**
 * Sums hourly-compensation rows named `'regular hours'`.
 *
 * @param compensation - The employee compensation entry.
 * @returns The total regular hours worked, or `0` when none are recorded.
 * @internal
 */
export const getRegularHours = (compensation: EmployeeCompensationInput) => {
  if (!compensation.hourlyCompensations) return 0

  return compensation.hourlyCompensations
    .filter(hourlyCompensation => hourlyCompensation.name?.toLowerCase() === 'regular hours')
    .reduce((sum, hourlyCompensation) => sum + parseFloat(hourlyCompensation.hours || '0'), 0)
}

/**
 * Sums the overtime hours (multiplier greater than `1`) from an employee compensation.
 *
 * @param compensation - The employee compensation entry.
 * @returns The total overtime hours, or `0` when the compensation is excluded or has none.
 * @internal
 */
export function getOvertimeHours(compensation: EmployeeCompensationInput) {
  if (!compensation.hourlyCompensations || compensation.excluded) {
    return 0
  }

  return compensation.hourlyCompensations
    .filter(hourlyCompensation => Number(hourlyCompensation.compensationMultiplier) > 1)
    .reduce((sum, hourlyCompensation) => sum + parseFloat(hourlyCompensation.hours || '0'), 0)
}

/**
 * Sums the paid-time-off hours from an employee compensation.
 *
 * @param compensation - The employee compensation entry.
 * @returns The total PTO hours, or `0` when none are recorded.
 * @internal
 */
export const getTotalPtoHours = (compensation: EmployeeCompensationInput) => {
  if (!compensation.paidTimeOff) {
    return 0
  }
  return compensation.paidTimeOff.reduce((sum, pto) => sum + parseFloat(pto.hours || '0'), 0)
}

/**
 * Sums fixed-compensation amounts excluding reimbursements and minimum-wage adjustments.
 *
 * @param compensation - The employee compensation entry.
 * @returns The total additional earnings amount, or `0` when none qualify.
 * @internal
 */
export const getAdditionalEarnings = (compensation: EmployeeCompensationInput) => {
  if (!compensation.fixedCompensations) {
    return 0
  }

  return compensation.fixedCompensations
    .filter(fixedCompensation => {
      const name = fixedCompensation.name?.toLowerCase() || ''
      const amount = parseFloat(fixedCompensation.amount || '0')
      return name !== 'reimbursement' && name !== 'minimum wage adjustment' && amount > 0
    })
    .reduce((sum, fixedCompensation) => sum + parseFloat(fixedCompensation.amount || '0'), 0)
}

/**
 * Returns the total reimbursement amount for an employee compensation.
 *
 * @remarks
 * Prefers the explicit `reimbursements` array when present; falls back to a fixed-compensation row named
 * `'Reimbursement'` for older payroll shapes.
 *
 * @param compensation - The employee compensation entry.
 * @returns The summed reimbursement amount, or `0` when none.
 * @internal
 */
export const getReimbursements = (compensation: EmployeeCompensationInput) => {
  if (compensation.reimbursements && compensation.reimbursements.length > 0) {
    return compensation.reimbursements.reduce(
      (sum, reimbursement) => sum + parseFloat(reimbursement.amount || '0'),
      0,
    )
  }

  if (!compensation.fixedCompensations) {
    return 0
  }

  const reimbursementComp = compensation.fixedCompensations.find(
    fixedCompensation => fixedCompensation.name?.toLowerCase() === 'reimbursement',
  )
  return reimbursementComp ? parseFloat(reimbursementComp.amount || '0') : 0
}

/**
 * Normalizes a reimbursement list for submission to the v2025-11-15 API.
 *
 * @remarks
 * - Drops named rows that would be no-ops on the server (zero amount with no existing uuid).
 * - Drops named rows with an existing uuid and zero amount — these are removals, and the backend's
 *   `replace_itemized_reimbursements` deletes any persisted reimbursement whose uuid is omitted from the
 *   incoming list.
 * - Consolidates multiple unnamed (description-less) rows into a single unnamed entry, since the API rejects
 *   more than one unnamed reimbursement per employee.
 * - When the consolidated unnamed total is zero, sends no unnamed entry at all. The backend's full-replace
 *   semantics then delete any persisted unnamed entry (unnamed entries never have uuids, so this is the only
 *   way to remove them).
 * - Maps the read shape (`description: string | null`) to the write shape (`description?: string`), omitting
 *   the field when there is no description.
 *
 * @param reimbursements - The reimbursements pulled from the prepared payroll.
 * @returns The normalized reimbursements ready to send on a payroll update.
 * @internal
 */
export const cleanupReimbursements = (
  reimbursements: Reimbursement[],
): PayrollUpdateReimbursements[] => {
  const consolidated: PayrollUpdateReimbursements[] = []
  let unnamedTotal = 0

  reimbursements.forEach(reimbursement => {
    const amount = reimbursement.amount
    const numericAmount = parseFloat(amount || '0')
    const description = reimbursement.description?.trim() || ''
    const uuid = reimbursement.uuid ?? undefined

    if (description === '') {
      unnamedTotal += numericAmount
      return
    }

    if (numericAmount === 0 && !uuid) {
      return
    }

    consolidated.push({
      amount,
      description,
      ...(uuid ? { uuid } : {}),
    })
  })

  if (unnamedTotal > 0) {
    consolidated.push({
      amount: unnamedTotal.toFixed(2),
    })
  }

  return consolidated
}

/**
 * Formats an hours value for display, rounding to two decimals and ensuring whole numbers render with `.0`.
 *
 * @param hours - The hours value to format.
 * @returns A string like `'40.0'` or `'37.25'`.
 * @internal
 */
export const formatHoursDisplay = (hours: number): string => {
  const rounded = roundToTwoDecimals(hours)

  if (rounded % 1 === 0) {
    return `${rounded}.0`
  }

  return rounded.toString()
}

const getHoursInPayPeriod = (paySchedule: PayScheduleObject): number => {
  if (!paySchedule.frequency) {
    return 0
  }

  return PAY_PERIOD_HOURS_MAPPINGS[paySchedule.frequency] || 0
}

const getEffectiveCompensation = (
  compensations: Compensation[],
  effectiveDate: Date,
): Compensation | null => {
  if (!compensations.length) return null

  const sorted = [...compensations].sort(
    (a, b) =>
      (a.effectiveDate ? new Date(a.effectiveDate).getTime() : 0) -
      (b.effectiveDate ? new Date(b.effectiveDate).getTime() : 0),
  )

  for (let i = sorted.length - 1; i >= 0; i--) {
    const currentDateString = sorted[i]?.effectiveDate
    const currentDate = currentDateString ? new Date(currentDateString) : null
    if (currentDate && currentDate <= effectiveDate) {
      return sorted[i] || null
    }
  }

  return sorted[0] || null
}

const getEffectiveMinimumWage = (
  minimumWages: MinimumWages[],
  effectiveDate: Date,
): MinimumWages | null => {
  if (!minimumWages.length) return null

  const sorted = [...minimumWages].sort(
    (a, b) =>
      (a.effectiveDate ? new Date(a.effectiveDate).getTime() : 0) -
      (b.effectiveDate ? new Date(b.effectiveDate).getTime() : 0),
  )

  for (let i = sorted.length - 1; i >= 0; i--) {
    const currentDateString = sorted[i]?.effectiveDate
    const currentDate = currentDateString ? new Date(currentDateString) : null
    if (currentDate && currentDate <= effectiveDate) {
      return sorted[i] || null
    }
  }

  return sorted[0] || null
}

const isSalaried = (compensation: Compensation): boolean => {
  return compensation.flsaStatus === 'Exempt' || compensation.flsaStatus === 'Salaried Nonexempt'
}

/**
 * Whether an FLSA status is eligible for regular-rate-of-pay overtime.
 *
 * @remarks
 * Only the nonexempt family (`Nonexempt`, `Salaried Nonexempt`,
 * `Commission Only Nonexempt`) earns overtime premiums, so only those statuses
 * warrant per-workweek breakdowns. `Exempt`, `Owner`, and
 * `Commission Only Exempt` are never overtime-eligible. An unknown status
 * returns `false` (treat as flat, never show meaningless workweek columns).
 *
 * @param flsaStatus - The employee's FLSA status, e.g. from `hourlyCompensations[].flsaStatus`.
 * @returns `true` only for the three nonexempt statuses.
 * @internal
 */
export const isOvertimeEligibleFlsaStatus = (flsaStatus: string | undefined): boolean =>
  flsaStatus === FlsaStatus.NONEXEMPT ||
  flsaStatus === FlsaStatus.SALARIED_NONEXEMPT ||
  flsaStatus === FlsaStatus.COMMISSION_ONLY_NONEXEMPT

const getTotalTipCompensations = (fixedCompensations: PayrollShowFixedCompensations[]): number => {
  if (!fixedCompensations.length) return 0

  return fixedCompensations
    .filter(fixedCompensation => {
      const name = fixedCompensation.name?.toLowerCase()
      const amount = parseFloat(fixedCompensation.amount || '0')
      return (name === 'paycheck tips' || name === 'cash tips') && amount > 0
    })
    .reduce((sum, fixedCompensation) => sum + parseFloat(fixedCompensation.amount || '0'), 0)
}

const calculateHourlyRate = (compensation: Compensation): number => {
  const rate = parseFloat(compensation.rate || '0')
  const paymentUnit = compensation.paymentUnit || 'Hour'

  switch (paymentUnit) {
    case 'Hour':
      return rate
    case 'Year':
      return rate / 2080 // 52 weeks * 40 hours
    case 'Month':
      return rate / 173.333333
    case 'Week':
      return rate / 40
    case 'Paycheck':
      return 0 // Paycheck rate is 0 for hourly calculation
    default:
      return rate
  }
}

const getHourlyRateForJob = (employee: Employee, jobUuid: string, effectiveDate: Date): number => {
  const job = employee.jobs?.find(j => j.uuid === jobUuid)
  if (!job?.compensations) {
    return 0
  }

  const compensation = getEffectiveCompensation(job.compensations, effectiveDate)
  return compensation ? calculateHourlyRate(compensation) : 0
}

const getPrimaryHourlyRate = (employee: Employee, effectiveDate: Date): number => {
  const primaryJob = getPrimaryJob(employee)
  if (!primaryJob?.compensations) {
    return 0
  }

  const compensation = getEffectiveCompensation(primaryJob.compensations, effectiveDate)
  return compensation ? calculateHourlyRate(compensation) : 0
}

/**
 * Sums the unused time-off hours paid out on a dismissal payroll's final paycheck.
 *
 * @param compensation - The employee compensation entry.
 * @returns The total `finalPayoutUnusedHoursInput` hours, or `0` when none are recorded.
 * @internal
 */
export const getTotalOutstandingPtoHours = (compensation: EmployeeCompensationInput): number => {
  if (!compensation.paidTimeOff) {
    return 0
  }

  return compensation.paidTimeOff.reduce(
    (sum, paidTimeOff) => sum + parseFloat(paidTimeOff.finalPayoutUnusedHoursInput || '0'),
    0,
  )
}

const getPtoHours = (
  compensation: EmployeeCompensationInput,
  isSalariedWithExpectedHours: boolean,
  hoursInPayPeriod: number,
  offCycle: boolean,
): number => {
  const regularPtoHours = getTotalPtoHours(compensation)

  if (offCycle) {
    const outstandingPtoHours = getTotalOutstandingPtoHours(compensation)
    return regularPtoHours + outstandingPtoHours
  }

  if (isSalariedWithExpectedHours) {
    return Math.min(hoursInPayPeriod, regularPtoHours)
  }

  return regularPtoHours
}

const calculateMinimumWageAdjustment = (
  primaryCompensation: Compensation,
  compensation: EmployeeCompensationInput,
  effectiveDate: Date,
): number => {
  if (!primaryCompensation.adjustForMinimumWage) return 0

  const effectiveMinWage = getEffectiveMinimumWage(
    primaryCompensation.minimumWages || [],
    effectiveDate,
  )
  if (!effectiveMinWage) {
    return 0
  }

  const totalHours =
    compensation.hourlyCompensations?.reduce(
      (sum, hourlyCompensation) => sum + parseFloat(hourlyCompensation.hours || '0'),
      0,
    ) || 0

  const hourlyRate = calculateHourlyRate(primaryCompensation)

  const totalTipCredit = (parseFloat(effectiveMinWage.wage || '0') - hourlyRate) * totalHours
  const totalTips = getTotalTipCompensations(compensation.fixedCompensations || [])

  return Math.max(0, totalTipCredit - totalTips)
}

const calculateRegularPlusOvertimePay = (
  compensation: EmployeeCompensationInput,
  employee: Employee,
  effectiveDate: Date,
  isSalariedWithExpectedHours: boolean,
  hoursInPayPeriod: number,
  ptoHours: number,
  isOffCycle: boolean,
): number => {
  if (!isOffCycle && isSalariedWithExpectedHours) {
    const primaryHourlyRate = getPrimaryHourlyRate(employee, effectiveDate)
    return primaryHourlyRate * (hoursInPayPeriod - ptoHours)
  }

  if (!compensation.hourlyCompensations || !employee.jobs) {
    return 0
  }

  const regularRatePay = compensation.hourlyCompensations.reduce((sum, hc) => {
    const hours = parseFloat(hc.hours || '0')
    const hourlyRate = getHourlyRateForJob(employee, hc.jobUuid || '', effectiveDate)
    return sum + hours * hourlyRate
  }, 0)

  const totalHours = compensation.hourlyCompensations.reduce((sum, hc) => {
    return sum + parseFloat(hc.hours || '0')
  }, 0)

  if (totalHours === 0) return regularRatePay

  const overtimeWeightedRate = roundToSixDecimals(regularRatePay / totalHours)

  // Calculate overtime pay for non-regular hours
  const overtimePay = compensation.hourlyCompensations
    .filter(hc => !isRegularHours(hc.name || ''))
    .reduce((sum, hc) => {
      const hours = parseFloat(hc.hours || '0')
      const multiplier = hc.compensationMultiplier || 1
      return sum + hours * overtimeWeightedRate * (multiplier - 1)
    }, 0)

  return regularRatePay + overtimePay
}

const calculatePtoPay = (
  compensation: EmployeeCompensationInput,
  employee: Employee,
  effectiveDate: Date,
  isSalariedWithExpectedHours: boolean,
  hoursInPayPeriod: number,
  offCycle: boolean,
): number => {
  const ptoHours = getPtoHours(
    compensation,
    isSalariedWithExpectedHours,
    hoursInPayPeriod,
    offCycle,
  )
  const primaryHourlyRate = getPrimaryHourlyRate(employee, effectiveDate)
  return ptoHours * primaryHourlyRate
}

const isSalariedWithPayPeriodExpectedHours = (
  compensation: EmployeeCompensationInput,
  isSalaried: boolean,
  hoursInPayPeriod: number,
): boolean => {
  if (!isSalaried) return false

  const regularHourlyCompensation = compensation.hourlyCompensations?.find(hourlyCompensation =>
    isRegularHours(hourlyCompensation.name || ''),
  )

  if (!regularHourlyCompensation) return false

  const regularHours = parseFloat(regularHourlyCompensation.hours || '0')
  return regularHours === hoursInPayPeriod
}

/**
 * Calculates an employee's gross pay for a payroll, combining regular and overtime pay,
 * additional earnings, PTO pay, and any minimum-wage adjustment.
 *
 * @remarks
 * Returns `0` when the compensation is excluded or the employee has no primary job compensation effective
 * on the given date. The result is rounded to two decimal places.
 *
 * @param compensation - The employee compensation entry from the payroll.
 * @param employee - The employee record (used to look up jobs and effective compensations).
 * @param compensationEffectiveDateString - ISO date used to resolve the effective compensation; defaults to now.
 * @param paySchedule - The pay schedule, used to derive expected hours per pay period.
 * @param payrollCategory - The payroll category; off-cycle categories change how PTO hours are summed.
 * @returns The gross pay amount.
 * @internal
 */
export const calculateGrossPay = (
  compensation: EmployeeCompensationInput,
  employee: Employee,
  compensationEffectiveDateString?: string,
  paySchedule?: PayScheduleObject,
  payrollCategory: PayrollCategory = PayrollCategory.Regular,
): number => {
  if (compensation.excluded) {
    return 0
  }

  const compensationEffectiveDate = compensationEffectiveDateString
    ? new Date(compensationEffectiveDateString)
    : new Date()

  const primaryJob = getPrimaryJob(employee)
  if (!primaryJob?.compensations) {
    return 0
  }

  const primaryCompensation = getEffectiveCompensation(
    primaryJob.compensations,
    compensationEffectiveDate,
  )

  if (!primaryCompensation) {
    return 0
  }

  const salaried = isSalaried(primaryCompensation)
  const hoursInPayPeriod = paySchedule ? getHoursInPayPeriod(paySchedule) : 0

  const isSalariedWithExpectedHours = isSalariedWithPayPeriodExpectedHours(
    compensation,
    salaried,
    hoursInPayPeriod,
  )

  const offCycle = isOffCyclePayroll(payrollCategory)

  const ptoHours = getPtoHours(
    compensation,
    isSalariedWithExpectedHours,
    hoursInPayPeriod,
    offCycle,
  )

  const regularPlusOvertimePay = calculateRegularPlusOvertimePay(
    compensation,
    employee,
    compensationEffectiveDate,
    isSalariedWithExpectedHours,
    hoursInPayPeriod,
    ptoHours,
    offCycle,
  )

  const fixedPay = getAdditionalEarnings(compensation)
  const ptoPay = calculatePtoPay(
    compensation,
    employee,
    compensationEffectiveDate,
    isSalariedWithExpectedHours,
    hoursInPayPeriod,
    offCycle,
  )
  const minimumWageAdjustment = calculateMinimumWageAdjustment(
    primaryCompensation,
    compensation,
    compensationEffectiveDate,
  )

  const total = regularPlusOvertimePay + fixedPay + ptoPay + minimumWageAdjustment
  return roundToTwoDecimals(total)
}

/**
 * Returns the high-level payroll type — `'External'`, `'Off-Cycle'`, or `'Regular'`.
 *
 * @param payroll - The payroll whose type to classify.
 * @returns The payroll type string.
 * @internal
 */
export const getPayrollType = (payroll: {
  external?: boolean
  offCycle?: boolean
}): PayrollType => {
  if (payroll.external) return 'External'
  if (payroll.offCycle) return 'Off-Cycle'
  return 'Regular'
}

/**
 * Returns whether an off-cycle reason indicates a dismissal payroll.
 *
 * @param offCycleReason - The payroll's off-cycle reason string.
 * @returns `true` when the reason matches the dismissed-employee reason.
 * @internal
 */
export const isDismissalPayroll = (offCycleReason?: string | null): boolean =>
  offCycleReason === OffCycleReasonType.DismissedEmployee

/**
 * Returns a formatted pay-period range, falling back to the formatted check date when the
 * payroll has no pay period.
 *
 * @remarks
 * Tax reconciliation payrolls always have a null `pay_period`, so anywhere a pay-period date
 * is used to identify a payroll on screen needs this fallback to avoid rendering blank space.
 *
 * @param payroll - The payroll to derive a date label for.
 * @param dateFormatter - The date formatter returned by {@link useDateFormatter}.
 * @returns The formatted pay-period range, or the formatted check date when no pay period exists.
 * @internal
 */
export const getPayPeriodOrCheckDateLabel = (
  payroll: {
    payPeriod?: { startDate?: string | null; endDate?: string | null } | null
    checkDate?: string | Date | null
  },
  dateFormatter: ReturnType<typeof useDateFormatter>,
): string => {
  const range = dateFormatter.formatPayPeriodRange(
    payroll.payPeriod?.startDate,
    payroll.payPeriod?.endDate,
  )
  return range || dateFormatter.formatShortWithYear(payroll.checkDate)
}

const OFF_CYCLE_REASON_LABELS: Record<string, string> = {
  Bonus: 'Bonus',
  Correction: 'Correction',
  'Transition from old pay schedule': 'Transition',
  'Dismissed employee': 'Dismissal',
  'Hired employee': 'New Hire',
  'Benefit reversal': 'Benefit Reversal',
  'Wage correction': 'Wage Correction',
  'Tax reconciliation': 'Tax Reconciliation',
  Reversal: 'Reversal',
  'Disability insurance distribution': 'Disability Insurance',
}

/**
 * Returns a human-readable label describing the payroll type, mapping off-cycle reasons to display strings.
 *
 * @param payroll - The payroll whose type to describe.
 * @returns `'External'`, `'Regular'`, `'Off-Cycle'`, or a label derived from the off-cycle reason
 *   (e.g. `'Bonus'`, `'Dismissal'`).
 * @internal
 */
export const getPayrollTypeLabel = (payroll: {
  external?: boolean
  offCycle?: boolean
  offCycleReason?: string | null
}): string => {
  if (payroll.external) return 'External'
  if (payroll.offCycle && payroll.offCycleReason) {
    return OFF_CYCLE_REASON_LABELS[payroll.offCycleReason] ?? payroll.offCycleReason
  }
  if (payroll.offCycle) return 'Off-Cycle'
  return 'Regular'
}

/**
 * Merges existing fixed compensations with placeholder entries for any compensation types the employee
 * doesn't yet have, then filters out excluded types and sorts the result alphabetically.
 *
 * @remarks
 * Owners (FLSA status `Owner`) never receive placeholder entries. Placeholders are added with `amount: '0.00'`
 * and the supplied `primaryJobUuid`.
 *
 * @param options - Inputs controlling which placeholder entries to add and which types to exclude.
 * @returns The merged, filtered, and sorted list of fixed compensations.
 * @internal
 */
export const getAdditionalEarningsCompensations = ({
  flsaStatus,
  existingFixedCompensations = [],
  primaryJobUuid,
  fixedCompensationTypes = [],
  excludedTypes = [],
}: {
  flsaStatus: string | undefined
  existingFixedCompensations?: FixedCompensations[]
  primaryJobUuid?: string
  fixedCompensationTypes?: PayrollFixedCompensationTypesType[]
  excludedTypes?: string[]
}): FixedCompensations[] => {
  const allFixedCompensations = [...existingFixedCompensations]

  if (flsaStatus !== FlsaStatus.OWNER && primaryJobUuid && fixedCompensationTypes.length > 0) {
    const compensationTypeNames = fixedCompensationTypes
      .map(type => type.name)
      .filter(Boolean) as string[]

    compensationTypeNames.forEach(compensationName => {
      const exists = allFixedCompensations.some(
        comp => comp.name?.toLowerCase() === compensationName.toLowerCase(),
      )

      if (!exists) {
        allFixedCompensations.push({
          name: compensationName,
          amount: '0.00',
          jobUuid: primaryJobUuid,
        })
      }
    })
  }

  // Filter and sort additional earnings (exclude specified types)
  return allFixedCompensations
    .filter(comp => comp.name && !excludedTypes.includes(comp.name))
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

/**
 * Sums gross pay, employer taxes, reimbursements, and benefits from a payroll's totals.
 *
 * @param payrollData - The payroll whose totals to sum.
 * @returns The total payroll cost, or `0` when `payrollData.totals` is missing.
 * @internal
 */
export const calculateTotalPayroll = (payrollData: Payroll) => {
  const totalPayroll = payrollData.totals
    ? Number(payrollData.totals.grossPay ?? 0) +
      Number(payrollData.totals.employerTaxes ?? 0) +
      Number(payrollData.totals.reimbursements ?? 0) +
      Number(payrollData.totals.benefits ?? 0)
    : 0

  return totalPayroll
}

/**
 * Converts a Date to Pacific Time considering Daylight Saving Time.
 * Returns the UTC offset in hours (e.g., -7 for PDT, -8 for PST).
 *
 * DST rules for Pacific Time:
 * - Starts: Second Sunday in March at 2:00 AM
 * - Ends: First Sunday in November at 2:00 AM
 */
const getPacificTimeOffset = (date: Date): number => {
  const year = date.getFullYear()

  const secondSundayMarch = new Date(year, 2, 1)
  secondSundayMarch.setDate(1 + (7 - secondSundayMarch.getDay()) + 7)

  const firstSundayNovember = new Date(year, 10, 1)
  firstSundayNovember.setDate(1 + ((7 - firstSundayNovember.getDay()) % 7))

  const isDST = date >= secondSundayMarch && date < firstSundayNovember
  return isDST ? -7 : -8
}

/**
 * Off-cycle reasons the cancel endpoint accepts. The API rejects any other reason, even when
 * `payrollStatusMeta.cancellable` is `true`.
 *
 * TODO: remove once the API's `cancellable` flag also checks the payroll type.
 */
const API_EDITABLE_OFF_CYCLE_REASONS = new Set<string>([
  OffCycleReasonType.Bonus,
  OffCycleReasonType.Correction,
  OffCycleReasonType.Adhoc,
  OffCycleReasonType.BenefitReversal,
  OffCycleReasonType.HiredEmployee,
  OffCycleReasonType.DismissedEmployee,
  OffCycleReasonType.TransitionFromOldPaySchedule,
])

const isApiEditablePayrollType = (payroll: Payroll): boolean => {
  if (payroll.external) return false
  if (!payroll.offCycle) return true
  return !!payroll.offCycleReason && API_EDITABLE_OFF_CYCLE_REASONS.has(payroll.offCycleReason)
}

/**
 * Returns the interpolation values for the cancel dialog's deadline sentence.
 *
 * @remarks
 * Translations place `time` and `date` themselves, so word order and the joining word stay
 * localizable. `deadline` is the legacy pre-joined English string, kept so existing
 * translations and partner overrides that use `{{deadline}}` keep rendering.
 *
 * @param payroll - The payroll whose `payrollDeadline` is shown.
 * @param dateFormatter - The date formatter returned by {@link useDateFormatter}.
 * @returns The `time`, `date`, and legacy `deadline` values in the user's local time zone.
 * @internal
 */
export const getCancelDeadlineValues = (
  payroll: { payrollDeadline?: string | Date | null },
  dateFormatter: ReturnType<typeof useDateFormatter>,
): { time: string; date: string; deadline: string } => {
  const { time, date } = dateFormatter.formatWithTime(payroll.payrollDeadline)
  return { time, date, deadline: date ? `${time} on ${date}` : time }
}

/**
 * Returns whether to show the cancel action for a payroll.
 *
 * @remarks
 * Shows cancel only when the API will accept it:
 *
 * - `payrollStatusMeta.cancellable` is `true`. A missing flag hides cancel, so fetch the payroll
 *   with `payroll_status_meta`.
 * - The payroll is processed and not external.
 * - It is a regular payroll, or an off-cycle payroll with one of the reasons listed above. The
 *   `cancellable` flag does not check the payroll type yet, so this helper does.
 * - It is before 4:00 PM PT on the `payrollDeadline` date, so a page left open past the cutoff
 *   stops offering cancel.
 *
 * The API can still refuse if a tax filing was already sent. The payroll data doesn't show that.
 *
 * @param payroll - The payroll to check, fetched with `payroll_status_meta`.
 * @returns `true` if cancel should be shown.
 * @internal
 */
export const canCancelPayroll = (payroll: Payroll): boolean => {
  if (payroll.payrollStatusMeta?.cancellable !== true) {
    return false
  }

  if (!payroll.processed) {
    return false
  }

  if (!isApiEditablePayrollType(payroll)) {
    return false
  }

  if (!payroll.payrollDeadline) {
    return false
  }

  const now = new Date()
  const deadline = new Date(payroll.payrollDeadline)

  const nowInPT = new Date(now.getTime() + getPacificTimeOffset(now) * MS_PER_HOUR)
  const deadlineInPT = new Date(deadline.getTime() + getPacificTimeOffset(deadline) * MS_PER_HOUR)

  const cutoffTime = new Date(deadlineInPT)
  cutoffTime.setUTCHours(16, 0, 0, 0)

  if (nowInPT >= cutoffTime) {
    return false
  }

  return true
}

/**
 * Whether a payroll has already been submitted, so it can no longer be prepared or edited.
 *
 * @remarks
 * Matches the processed check `PayrollOverview` uses to switch from Edit to Cancel. Only a
 * cancel makes a submitted payroll editable again. The `submitting` status is deliberately not
 * counted: a recalculation of an already-calculated payroll reports that same status.
 *
 * @param payroll - The payroll as returned by the payroll GET.
 * @returns `true` once the payroll is processed.
 * @internal
 */
export const isPayrollSubmitted = (
  payroll: Pick<PayrollShow, 'processed' | 'processingRequest'> | undefined,
): boolean =>
  payroll?.processed === true ||
  payroll?.processingRequest?.status === PAYROLL_PROCESSING_STATUS.submit_success

const HOURS_PER_DAY = 24
const MICRO_HOURS_PER_HOUR = 1_000_000
const WORKED_HOURS_COMPENSATION_NAMES: ReadonlySet<string> = new Set(HOURS_COMPENSATION_NAMES)

/**
 * Whether an hourly compensation line counts as worked hours toward the pay
 * period cap (regular, overtime, and double-overtime hours). Paid time off is
 * tracked separately and never counts. Names match exactly, as the Gusto
 * Embedded API matches them; any other hourly line is not counted.
 *
 * @param name - The hourly compensation name.
 * @returns `true` when the line's hours count toward {@link getMaxPayPeriodHours}.
 * @internal
 */
export const isWorkedHoursCompensationName = (name: string): boolean =>
  WORKED_HOURS_COMPENSATION_NAMES.has(name)

/**
 * The most hours an employee can work in a pay period: 24 for each day the
 * period spans, counting both the start and end dates.
 *
 * @remarks
 * Mirrors the Gusto Embedded API, which rejects a payroll update when one
 * employee's regular, overtime, and double-overtime hours, summed across all of
 * their jobs, exceed this cap. Paid time off doesn't count toward it. Both dates
 * parse to local midnight, so the day count rounds to absorb a daylight saving shift.
 *
 * @param payPeriod - The prepared payroll's pay period, with `YYYY-MM-DD` boundaries.
 * @returns The cap in hours, or `undefined` when a boundary is missing or unparseable.
 * @internal
 */
export const getMaxPayPeriodHours = (
  payPeriod: { startDate?: string | null; endDate?: string | null } | undefined,
): number | undefined => {
  const start = normalizeToDate(payPeriod?.startDate)
  const end = normalizeToDate(payPeriod?.endDate)
  if (!start || !end) return undefined
  const days = Math.round((end.getTime() - start.getTime()) / (MS_PER_HOUR * HOURS_PER_DAY)) + 1
  return days > 0 ? days * HOURS_PER_DAY : undefined
}

/**
 * Finds the worked-hours entries to flag when one employee's entries add up to
 * more than the pay period cap.
 *
 * @remarks
 * Sums in whole millionths of an hour so decimal inputs add exactly. Adding the
 * floats directly can drift past the cap (`6.4 + 9.8 + 7.8` comes out above `24`).
 * Blank, zero, and non-numeric values count as zero and are never flagged.
 *
 * @typeParam TEntry - An entry carrying one worked-hours input, plus whatever the caller needs to flag it.
 * @param entries - Every worked-hours entry for the employee, across all jobs and workweeks.
 * @param maxHours - The cap from {@link getMaxPayPeriodHours}.
 * @returns Every entry holding hours when the total is over the cap, otherwise an empty array.
 * @internal
 */
export const getEntriesExceedingMaxPayPeriodHours = <TEntry extends { hours?: string | null }>(
  entries: TEntry[],
  maxHours: number,
): TEntry[] => {
  const toMicroHours = (hours: string | null | undefined) => {
    const parsed = parseFloat(hours ?? '')
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * MICRO_HOURS_PER_HOUR) : 0
  }
  const totalMicroHours = entries.reduce((total, entry) => total + toMicroHours(entry.hours), 0)
  if (totalMicroHours <= maxHours * MICRO_HOURS_PER_HOUR) return []
  return entries.filter(entry => toMicroHours(entry.hours) > 0)
}

/**
 * Builds the error shown when a payroll is already submitted, in place of calling prepare.
 *
 * @remarks
 * Uses the `api_error` category because it stands in for the 422 that prepare returns for a
 * submitted payroll, so it surfaces the same way that error did.
 *
 * @returns An {@link SDKInternalError} explaining the payroll can no longer be edited.
 * @internal
 */
export const createPayrollAlreadySubmittedError = (): SDKInternalError =>
  new SDKInternalError(
    'This payroll has already been submitted, so it can no longer be edited. To make changes, cancel the payroll and run it again.',
    'api_error',
  )
