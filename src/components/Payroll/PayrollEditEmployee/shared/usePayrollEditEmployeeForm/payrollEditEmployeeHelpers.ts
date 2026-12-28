import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { EarningTypeList } from '@gusto/embedded-api/models/components/earningtypelist'
import {
  PayrollUpdatePaymentMethod,
  type PayrollUpdateEmployeeCompensations,
} from '@gusto/embedded-api/models/components/payrollupdate'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import type {
  PayrollEditEmployeeFormData,
  PayrollEditEmployeeFormOutputs,
} from './payrollEditEmployeeSchema'
import { PayrollCategory } from '@/components/Payroll/payrollTypes'
import { cleanupReimbursements, normalizeCompensationName } from '@/components/Payroll/helpers'
import { SDKInternalError } from '@/types/sdkError'
import {
  COMPENSATION_NAME_DOUBLE_OVERTIME,
  COMPENSATION_NAME_OVERTIME,
  COMPENSATION_NAME_REIMBURSEMENT,
  EXCLUDED_ADDITIONAL_EARNINGS,
  FlsaStatus,
} from '@/shared/constants'
import { ensureRequired } from '@/helpers/ensureRequired'

/** One fixed-compensation line off the prepared compensation. */
type FixedCompensationEntry = NonNullable<
  PayrollEmployeeCompensationsType['fixedCompensations']
>[number]

/**
 * Normalized form of a workweek: the API exposes
 * `{ startDate?: RFCDate; endDate?: RFCDate }`, but the hook keys week-maps by
 * `YYYY-MM-DD` strings and builds breakdowns from them, so both boundaries are
 * required strings here. Surfaced on the hook's `data.workweeks` so the UI can
 * label each per-workweek column without re-parsing the raw API workweeks.
 *
 * @internal
 */
export interface NormalizedWorkweek {
  startDate: string
  endDate: string
}

/**
 * Normalizes the prepared payroll's top-level `workweeks` into
 * {@link NormalizedWorkweek} boundary strings, falling back to a single
 * pay-period-spanning workweek when the API returns no workweek boundaries.
 *
 * @param workweeks - The prepared payroll's top-level `workweeks` (RFCDate boundaries), possibly `null`.
 * @param payPeriod - The prepared payroll's `payPeriod`, used as the single-workweek fallback.
 * @returns One entry per workweek; a single entry spanning the pay period when none are supplied.
 * @throws SDKInternalError when neither workweeks nor a pay period are present (a malformed prepared payroll).
 * @internal
 */
export function normalizeWorkweeks(
  workweeks: Array<{ startDate?: RFCDate; endDate?: RFCDate }> | null | undefined,
  payPeriod: { startDate?: string | null; endDate?: string | null } | undefined,
): NormalizedWorkweek[] {
  const normalized = (workweeks ?? []).flatMap(week =>
    week.startDate && week.endDate
      ? [{ startDate: week.startDate.toString(), endDate: week.endDate.toString() }]
      : [],
  )

  if (normalized.length > 0) {
    return normalized
  }

  if (payPeriod?.startDate && payPeriod.endDate) {
    return [{ startDate: payPeriod.startDate, endDate: payPeriod.endDate }]
  }

  // A prepared payroll always carries a pay period, so reaching here means the
  // response was malformed. Fail loud rather than build an empty, mis-keyed form
  // that could submit an employee's pay against a blank workweek.
  throw new SDKInternalError('Prepared payroll has no workweeks or pay period to derive from')
}

/**
 * Collects the names of earning types included in the regular-rate-of-pay
 * overtime calculation. These earnings render in the workweek-breakdown
 * additional-earnings section; all others fall into the flat `overtimeExcludedEarnings` section.
 *
 * @param earningTypeList - The company's default and custom earning types.
 * @returns A set of earning-type names with `includedInOvertimePay` set.
 * @internal
 */
export function collectOvertimeEarningNames(
  earningTypeList: EarningTypeList | undefined,
): Set<string> {
  const names = new Set<string>()
  for (const earningType of [
    ...(earningTypeList?.default ?? []),
    ...(earningTypeList?.custom ?? []),
  ]) {
    if (earningType.name && earningType.includedInOvertimePay) {
      names.add(earningType.name)
    }
  }
  return names
}

/**
 * Merges the employee's existing fixed compensations with a blank placeholder for
 * every payroll fixed-compensation type they don't yet have, mirroring the stable editor
 * (`getAdditionalEarningsCompensations`). This is what lets the editor surface an
 * empty input for Bonus, Commission, etc. even when the prepared payroll carries
 * no fixed compensations. Placeholders attach to the primary job and carry no
 * amount (blank), so an untouched earning submits as zero without altering pay.
 *
 * @remarks
 * Owners (FLSA status `Owner`) never receive placeholders. Earning types that are
 * handled elsewhere or never shown as additional earnings
 * ({@link EXCLUDED_ADDITIONAL_EARNINGS}) and inactive types are skipped. The
 * result is sorted alphabetically by name. The regular-rate-of-pay split between
 * additional earnings and `overtimeExcludedEarnings` happens downstream via `overtimeEarningNames`;
 * this helper only decides which earning lines exist.
 *
 * @param existingFixedCompensations - The prepared compensation's fixed compensations.
 * @param fixedCompensationTypes - The prepared payroll's `fixedCompensationTypes` (the same source the stable editor uses).
 * @param primaryJobUuid - The employee's primary job UUID; placeholders attach here.
 * @param flsaStatus - The employee's FLSA status; owners get no placeholders.
 * @returns The merged, filtered, alphabetically sorted fixed-compensation lines.
 * @internal
 */
export function resolveEditableFixedCompensations(
  existingFixedCompensations: FixedCompensationEntry[] | undefined,
  fixedCompensationTypes: Array<{ name?: string | null }> | undefined,
  primaryJobUuid: string | undefined,
  flsaStatus: string | undefined,
): FixedCompensationEntry[] {
  const merged: FixedCompensationEntry[] = [...(existingFixedCompensations ?? [])]

  if (flsaStatus !== FlsaStatus.OWNER && primaryJobUuid) {
    for (const compensationType of fixedCompensationTypes ?? []) {
      const name = compensationType.name
      if (!name) continue
      if (EXCLUDED_ADDITIONAL_EARNINGS.includes(name)) continue
      const exists = merged.some(entry => entry.name?.toLowerCase() === name.toLowerCase())
      if (!exists) merged.push({ name, jobUuid: primaryJobUuid })
    }
  }

  return merged
    .filter(entry => entry.name && !EXCLUDED_ADDITIONAL_EARNINGS.includes(entry.name))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
}

/**
 * Whether the employee's prepared compensation already carries non-zero
 * Overtime or Double-overtime hours.
 *
 * @remarks
 * Used to default the single `withOvertime` flag: an employee who already
 * has real overtime hours starts with the workweek split shown rather than
 * requiring an extra click to see data that's already there.
 *
 * @param hourlyCompensations - The prepared compensation's hourly lines.
 * @returns `true` when any Overtime or Double-overtime line has hours greater than zero.
 * @internal
 */
export function hasExistingOvertimeHours(
  hourlyCompensations: PayrollEmployeeCompensationsType['hourlyCompensations'] | undefined,
): boolean {
  return (hourlyCompensations ?? []).some(
    compensation =>
      (compensation.name === COMPENSATION_NAME_OVERTIME ||
        compensation.name === COMPENSATION_NAME_DOUBLE_OVERTIME) &&
      parseFloat(compensation.hours ?? '0') > 0,
  )
}

/**
 * Whether a line carries `breakdowns` and every one of them lines up with a
 * workweek in `workweeks` (matching both its start and end date). Workweeks
 * without a breakdown are allowed: the API omits zero-value workweeks from a
 * calculated payroll, so a line split as 30/30/0 comes back with only two
 * breakdowns.
 */
function lineBreakdownsMatchWorkweeks(
  breakdowns: Array<{ startDate?: RFCDate; endDate?: RFCDate }> | undefined,
  workweeks: NormalizedWorkweek[],
): boolean {
  if (!breakdowns || breakdowns.length === 0) return false
  return breakdowns.every(breakdown =>
    workweeks.some(
      workweek =>
        breakdown.startDate?.toString() === workweek.startDate &&
        breakdown.endDate?.toString() === workweek.endDate,
    ),
  )
}

/**
 * Whether any of the employee's hourly-compensation lines already carries a
 * real, per-workweek `breakdowns` array that lines up with the current pay
 * period's workweeks (some workweeks may be missing, never misaligned).
 *
 * @remarks
 * Used alongside {@link hasExistingOvertimeHours} to default the single
 * `withOvertime` flag: an employee whose hours are already broken down by
 * workweek (e.g. a previous edit entered real per-week values) starts with the
 * workweek split shown, seeded from those breakdowns rather than from a blank
 * or first-cell-only guess. See {@link buildWeekMap}, which applies the same
 * per-line check to decide each line's population mode.
 *
 * @param hourlyCompensations - The prepared compensation's hourly lines.
 * @param workweeks - Normalized workweeks for the pay period.
 * @returns `true` when at least one hourly line's breakdowns all line up with workweeks.
 * @internal
 */
export function hasBreakdownsMatchingWorkweeks(
  hourlyCompensations: PayrollEmployeeCompensationsType['hourlyCompensations'] | undefined,
  workweeks: NormalizedWorkweek[],
): boolean {
  return (hourlyCompensations ?? []).some(compensation =>
    lineBreakdownsMatchWorkweeks(compensation.breakdowns, workweeks),
  )
}

/**
 * Trims an API decimal string (e.g. `"40.000"`, `"500.00"`) to a clean editable
 * value (`"40"`, `"500"`), preserving real fractional parts (`"40.5"`). A blank
 * or non-numeric value returns `''` (meaning "not provided").
 */
function formatAmountInput(value: string | null | undefined): string {
  if (value == null || value === '') return ''
  const parsed = parseFloat(value)
  return Number.isNaN(parsed) ? '' : parsed.toString()
}

/**
 * Seeds a cell from a line's total: same as {@link formatAmountInput} except a
 * zero total yields `''` rather than `"0"`. A line whose total is zero (e.g. an
 * Overtime line with no overtime) should render as a blank cell the user can
 * fill in, not a pre-filled `0` — and a pre-filled `0` would also count as a
 * filled cell, tripping the per-row "fill every workweek" check for a line the
 * user never actually touched. Only used for total-seeded cells, never for real
 * per-week breakdown values (a genuine `0` breakdown must survive as `0`).
 */
function formatSeededTotal(value: string | null | undefined): string {
  const formatted = formatAmountInput(value)
  return formatted === '0' ? '' : formatted
}

/**
 * Builds one job+name line's week map in one of three shapes, gated by
 * `isSplit` (`workweeks.length > 1 && isOvertimeEligible && withOvertime`):
 *
 * - Collapsed (`isSplit` false): a single key — the first workweek's start —
 *   holding the total. No key is emitted for any other workweek, which is what
 *   keeps a collapsed row's per-row validation a no-op (see
 *   {@link createPayrollEditEmployeeSchema}).
 * - Split, breakdowns match ({@link hasBreakdownsMatchingWorkweeks} true for
 *   this line): one key per workweek, each seeded from its real breakdown value.
 *   A workweek with no breakdown is left blank rather than assumed to be zero,
 *   so the user must fill it in (enforced by the schema's per-row check).
 * - Split, no matching breakdowns: one key per workweek, with only the first
 *   seeded (from the total) and the rest left blank — never auto-distributed,
 *   so the user must fill them in (enforced by the schema's per-row check).
 */
function buildWeekMap(
  workweeks: NormalizedWorkweek[],
  total: string | undefined,
  breakdowns:
    Array<{ startDate?: RFCDate; endDate?: RFCDate; hours?: string; amount?: string }> | undefined,
  isSplit: boolean,
): Record<string, string> {
  const firstWorkweekStart = workweeks[0]?.startDate ?? ''

  if (!isSplit) {
    return { [firstWorkweekStart]: formatSeededTotal(total) }
  }

  const weekMap: Record<string, string> = {}
  if (lineBreakdownsMatchWorkweeks(breakdowns, workweeks)) {
    workweeks.forEach(workweek => {
      const breakdown = breakdowns?.find(
        entry => entry.startDate?.toString() === workweek.startDate,
      )
      weekMap[workweek.startDate] = formatAmountInput(breakdown?.hours ?? breakdown?.amount)
    })
  } else {
    workweeks.forEach((workweek, index) => {
      weekMap[workweek.startDate] = index === 0 ? formatSeededTotal(total) : ''
    })
  }
  return weekMap
}

/**
 * Builds a job-UUID → compensation-name → value dictionary from flat entries.
 * `Object.fromEntries` defines each key as a normal data property rather than
 * going through `[[Set]]`, so an API-supplied `__proto__`/`constructor`/
 * `prototype` key lands as an ordinary own property instead of touching
 * `Object.prototype` — unlike building the dictionary via `dict[key] = value`
 * assignment, this needs no null-prototype intermediate.
 */
function buildNestedDictionary<T>(
  entries: ReadonlyArray<readonly [jobUuid: string, name: string, value: T]>,
): Record<string, Record<string, T>> {
  const byJob = new Map<string, Array<readonly [string, T]>>()
  for (const [jobUuid, name, value] of entries) {
    const pairs = byJob.get(jobUuid)
    if (pairs) {
      pairs.push([name, value])
    } else {
      byJob.set(jobUuid, [[name, value]])
    }
  }
  return Object.fromEntries(
    Array.from(byJob, ([jobUuid, pairs]) => [jobUuid, Object.fromEntries(pairs)]),
  )
}

/**
 * Derives the form's default values from the employee's prepared compensation.
 *
 * @remarks
 * Hourly and additional earnings are expanded into per-workweek maps via
 * {@link buildWeekMap}: collapsed to the total when not split, seeded from real
 * breakdowns or first-cell-only otherwise. Time off, final payout,
 * reimbursements, and payment method are read straight off the compensation.
 *
 * @param employeeCompensation - The employee's prepared compensation, if loaded.
 * @param workweeks - Normalized workweeks for the pay period.
 * @param withOvertime - The single, form-wide overtime-mode flag (see {@link hasExistingOvertimeHours}, {@link hasBreakdownsMatchingWorkweeks}, `actions.addOvertime`). Gates splitting alongside `isOvertimeEligible`.
 * @returns Default {@link PayrollEditEmployeeFormData} for `useForm`.
 * @internal
 */
export function derivePayrollEditEmployeeDefaults(
  employeeCompensation: PayrollEmployeeCompensationsType | undefined,
  workweeks: NormalizedWorkweek[],
  hasDirectDepositSetup: boolean,
  overtimeEarningNames: Set<string>,
  isOvertimeEligible: boolean,
  withOvertime: boolean,
  fixedCompensations: FixedCompensationEntry[] = employeeCompensation?.fixedCompensations ?? [],
): PayrollEditEmployeeFormData {
  // Only overtime-eligible employees split hours/earnings by workweek, and only
  // while the single `withOvertime` flag is on; everyone else renders (and
  // seeds) flat, even on a multi-workweek payroll.
  const isSplit = workweeks.length > 1 && isOvertimeEligible && withOvertime

  const hourEntries: Array<readonly [string, string, Record<string, string>]> = []
  for (const compensation of employeeCompensation?.hourlyCompensations ?? []) {
    if (!compensation.jobUuid || !compensation.name) continue
    hourEntries.push([
      compensation.jobUuid,
      compensation.name,
      buildWeekMap(workweeks, compensation.hours, compensation.breakdowns, isSplit),
    ])
  }
  const hours = buildNestedDictionary(hourEntries)

  // Earnings whose earning type is included in the regular-rate-of-pay overtime
  // calculation stay workweek-breakdown; the rest are flat and land in `overtimeExcludedEarnings`.
  // The hook owns this bucketing so the UI just renders each section.
  const overtimeIncludedEntries: Array<readonly [string, string, Record<string, string>]> = []
  const overtimeExcludedEntries: Array<readonly [string, string, string]> = []
  for (const compensation of fixedCompensations) {
    if (!compensation.jobUuid || !compensation.name) continue
    if (overtimeEarningNames.has(compensation.name)) {
      overtimeIncludedEntries.push([
        compensation.jobUuid,
        compensation.name,
        buildWeekMap(workweeks, compensation.amount, compensation.breakdowns, isSplit),
      ])
    } else {
      overtimeExcludedEntries.push([
        compensation.jobUuid,
        compensation.name,
        formatAmountInput(compensation.amount),
      ])
    }
  }
  const overtimeIncludedEarnings = buildNestedDictionary(overtimeIncludedEntries)
  const overtimeExcludedEarnings = buildNestedDictionary(overtimeExcludedEntries)

  const timeOff: PayrollEditEmployeeFormData['timeOff'] = {}
  const finalPayout: PayrollEditEmployeeFormData['finalPayout'] = {}
  for (const entry of employeeCompensation?.paidTimeOff ?? []) {
    if (!entry.name) continue
    timeOff[entry.name] = formatAmountInput(entry.hours)
    finalPayout[entry.name] = formatAmountInput(entry.finalPayoutUnusedHoursInput)
  }

  const reimbursements: PayrollEditEmployeeFormData['reimbursements'] = (
    employeeCompensation?.reimbursements ?? []
  ).map(reimbursement => ({
    uuid: reimbursement.uuid ?? null,
    description: reimbursement.description ?? '',
    amount: reimbursement.amount,
    recurring: reimbursement.recurring ?? false,
  }))

  return {
    hours,
    overtimeIncludedEarnings,
    overtimeExcludedEarnings,
    timeOff,
    finalPayout,
    reimbursements,
    reimbursementDraft: { description: '', amount: '' },
    paymentMethod: resolvePaymentMethod(employeeCompensation?.paymentMethod, hasDirectDepositSetup),
  }
}

/**
 * Resolves the default payment method, mirroring the stable component (#2683):
 * an employee with no direct deposit set up defaults to (and is forced to)
 * `Check`, even when the prepared payroll carried `Direct Deposit` or nothing.
 * `Historical` is treated as unset. The result is always `Direct Deposit` or
 * `Check` — never `Historical` — since those are the only values the update
 * endpoint accepts.
 */
function resolvePaymentMethod(
  paymentMethod: string | null | undefined,
  hasDirectDepositSetup: boolean,
): PayrollUpdatePaymentMethod {
  if (paymentMethod === PayrollUpdatePaymentMethod.Check) return PayrollUpdatePaymentMethod.Check
  if (paymentMethod === PayrollUpdatePaymentMethod.DirectDeposit && hasDirectDepositSetup) {
    return PayrollUpdatePaymentMethod.DirectDeposit
  }
  return hasDirectDepositSetup
    ? PayrollUpdatePaymentMethod.DirectDeposit
    : PayrollUpdatePaymentMethod.Check
}

function originalTotals<T extends { jobUuid?: string; name?: string }>(
  compensations: T[] | undefined,
  selectTotal: (compensation: T) => string | null | undefined,
): Map<string, string> {
  const totals = new Map<string, string>()
  for (const compensation of compensations ?? []) {
    if (!compensation.jobUuid || !compensation.name) continue
    totals.set(`${compensation.jobUuid}|${compensation.name}`, selectTotal(compensation) ?? '')
  }
  return totals
}

// Precision of the per-workweek values being summed: dollar amounts carry cents,
// hours up to six places.
const AMOUNT_DECIMALS = 2
const HOURS_DECIMALS = 6

/**
 * Sums per-workweek input values in integer minor units, then scales back.
 *
 * @remarks
 * Each value is already bounded to `decimals` places, so scaling it to an
 * integer (cents for amounts, millionths for hours) and summing those integers
 * is exact. Float-accumulating the decimals directly and rounding at the end
 * would instead leak binary error into the wire value (e.g. `0.1 + 0.2` →
 * `"0.30000000000000004"`), which the payroll API should never receive.
 */
function sumWeekValues(
  weekMap: Record<string, string>,
  workweeks: NormalizedWorkweek[],
  decimals: number,
): string {
  const factor = 10 ** decimals
  const totalMinorUnits = workweeks.reduce((total, workweek) => {
    const value = parseFloat(weekMap[workweek.startDate] ?? '0') || 0
    return total + Math.round(value * factor)
  }, 0)
  return String(totalMinorUnits / factor)
}

/**
 * Returns a copy of one week-mapped section (`hours` or `overtimeIncludedEarnings`)
 * with every cell that loaded with a value but is now empty coerced to `"0"`, so a
 * user who clears a pre-filled workweek input submits an explicit zero for it rather
 * than leaving it blank. "Loaded with a value" means the matching cell in `defaults`
 * is non-empty; a cell that was blank at load is left untouched (it stays subject to
 * the per-row "fill every workweek" validation). Returns `null` when nothing changed,
 * so the caller can skip a redundant form update.
 */
function zeroFillClearedSection(
  current: Record<string, Record<string, Record<string, string>>>,
  defaults: Record<string, Record<string, Record<string, string>>>,
): Record<string, Record<string, Record<string, string>>> | null {
  let changed = false
  const next: Record<string, Record<string, Record<string, string>>> = {}
  for (const [jobUuid, names] of Object.entries(current)) {
    const nextNames: Record<string, Record<string, string>> = {}
    for (const [name, weekMap] of Object.entries(names)) {
      const nextWeekMap: Record<string, string> = {}
      for (const [week, value] of Object.entries(weekMap)) {
        const loaded = defaults[jobUuid]?.[name]?.[week]
        if (value === '' && loaded != null && loaded !== '') {
          nextWeekMap[week] = '0'
          changed = true
        } else {
          nextWeekMap[week] = value
        }
      }
      nextNames[name] = nextWeekMap
    }
    next[jobUuid] = nextNames
  }
  return changed ? next : null
}

/**
 * Coerces cleared-from-loaded workweek cells to `"0"` across both week-mapped
 * sections (`hours`, `overtimeIncludedEarnings`).
 *
 * @remarks
 * Run just before submit: a workweek input that loaded with a value and was
 * cleared by the user should submit an explicit `0` for that cell (whether split
 * by workweek or collapsed to a single box), instead of falling back to the
 * original value or being blocked by the per-row completeness check. Cells that
 * were blank at load are untouched. Each returned section is present only when it
 * actually changed, so the caller can `setValue` selectively.
 *
 * @param current - The live form values.
 * @param defaults - The form's loaded defaults (the API-seeded baseline for the current split mode).
 * @returns The coerced `hours` and/or `overtimeIncludedEarnings` sections, each omitted when unchanged.
 * @internal
 */
export function zeroFillClearedWorkweekCells(
  current: Pick<PayrollEditEmployeeFormData, 'hours' | 'overtimeIncludedEarnings'>,
  defaults: Pick<PayrollEditEmployeeFormData, 'hours' | 'overtimeIncludedEarnings'>,
): Partial<Pick<PayrollEditEmployeeFormData, 'hours' | 'overtimeIncludedEarnings'>> {
  const hours = zeroFillClearedSection(current.hours, defaults.hours)
  const overtimeIncludedEarnings = zeroFillClearedSection(
    current.overtimeIncludedEarnings,
    defaults.overtimeIncludedEarnings,
  )
  return {
    ...(hours ? { hours } : {}),
    ...(overtimeIncludedEarnings ? { overtimeIncludedEarnings } : {}),
  }
}

/**
 * Builds the `PayrollUpdate` employee-compensation payload from form values.
 *
 * @remarks
 * When the pay period spans a single workweek (or the employee isn't split by
 * workweek), totals are sent without `breakdowns`. When split, each hourly and
 * additional-earning line is decided independently — per line, not per job
 * (the API models breakdowns on each compensation line, not as a per-job
 * all-or-nothing unit):
 *
 * - A fully-filled line (every workweek cell has a value) sends `breakdowns`
 *   tiling every workweek exactly, with the total equal to the sum of the
 *   per-week values.
 * - An entirely blank line sends nothing for it — no `breakdowns`, no
 *   fabricated `0`, no fabricated total — leaving it as the flat, untouched
 *   value it already was.
 * - A partial line (some but not all cells filled) can never reach this
 *   function: {@link createPayrollEditEmployeeSchema}'s per-row check blocks
 *   submit until every cell in a touched row is filled.
 *
 * @param formData - Current parsed form values.
 * @param employeeCompensation - The prepared compensation, for identifying metadata (`version`, `employeeUuid`).
 * @param workweeks - Normalized workweeks for the pay period.
 * @param payrollCategory - The payroll category, controlling payroll-specific fields.
 * @param isOvertimeEligible - Whether the employee is overtime-eligible (nonexempt family).
 * @param withOvertime - The single, form-wide overtime-mode flag. Gates splitting alongside `isOvertimeEligible` and `workweeks.length > 1`; when `false`, every line submits its flat (collapsed) value regardless of eligibility.
 * @returns The employee-compensation entry for the `PayrollUpdate` request body.
 * @internal
 */
export function buildPayrollUpdateEmployeeCompensation(
  formData: PayrollEditEmployeeFormOutputs,
  employeeCompensation: PayrollEmployeeCompensationsType | undefined,
  workweeks: NormalizedWorkweek[],
  payrollCategory: PayrollCategory,
  isOvertimeEligible: boolean,
  withOvertime: boolean,
): PayrollUpdateEmployeeCompensations {
  // Breakdowns are emitted only when the line is actually split by workweek:
  // multiple workweeks, an overtime-eligible employee, and `withOvertime` on.
  // This must match the field builder's gate so what renders and what submits
  // never drift.
  const isSplit = workweeks.length > 1 && isOvertimeEligible && withOvertime
  const hasValue = (value: string | undefined) => value != null && value !== ''
  const originalHours = originalTotals(
    employeeCompensation?.hourlyCompensations,
    comp => comp.hours,
  )
  const originalAmounts = originalTotals(
    employeeCompensation?.fixedCompensations,
    comp => comp.amount,
  )
  const isRowFilled = (weekMap: Record<string, string>) =>
    workweeks.every(workweek => hasValue(weekMap[workweek.startDate]))
  const collapsedValue = (
    jobUuid: string,
    name: string,
    weekMap: Record<string, string>,
    originals: Map<string, string>,
  ) => {
    const single = weekMap[workweeks[0]?.startDate ?? '']
    return single !== undefined && hasValue(single)
      ? single
      : (originals.get(`${jobUuid}|${name}`) ?? '0')
  }

  const hourlyCompensations = Object.entries(formData.hours).flatMap(([jobUuid, names]) =>
    Object.entries(names).flatMap(([name, weekMap]) => {
      if (!isSplit) {
        return [{ jobUuid, name, hours: collapsedValue(jobUuid, name, weekMap, originalHours) }]
      }
      if (!isRowFilled(weekMap)) return []
      return [
        {
          jobUuid,
          name,
          hours: sumWeekValues(weekMap, workweeks, HOURS_DECIMALS),
          breakdowns: workweeks.map(workweek => ({
            startDate: new RFCDate(workweek.startDate),
            endDate: new RFCDate(workweek.endDate),
            hours: ensureRequired(weekMap[workweek.startDate]),
          })),
        },
      ]
    }),
  )

  const breakdownEarnings = Object.entries(formData.overtimeIncludedEarnings).flatMap(
    ([jobUuid, names]) =>
      Object.entries(names).flatMap(([name, weekMap]) => {
        if (!isSplit) {
          return [
            { jobUuid, name, amount: collapsedValue(jobUuid, name, weekMap, originalAmounts) },
          ]
        }
        if (!isRowFilled(weekMap)) return []
        return [
          {
            jobUuid,
            name,
            amount: sumWeekValues(weekMap, workweeks, AMOUNT_DECIMALS),
            breakdowns: workweeks.map(workweek => ({
              startDate: new RFCDate(workweek.startDate),
              endDate: new RFCDate(workweek.endDate),
              amount: ensureRequired(weekMap[workweek.startDate]),
            })),
          },
        ]
      }),
  )

  // Non-overtime earnings never carry breakdowns; they are sent as flat totals.
  const flatEarnings = Object.entries(formData.overtimeExcludedEarnings).flatMap(
    ([jobUuid, names]) =>
      Object.entries(names).map(([name, amount]) => ({
        jobUuid,
        name,
        amount: hasValue(amount) ? amount : (originalAmounts.get(`${jobUuid}|${name}`) ?? '0'),
      })),
  )

  const fixedCompensations = [...breakdownEarnings, ...flatEarnings].filter(
    entry =>
      normalizeCompensationName(entry.name) !==
      normalizeCompensationName(COMPENSATION_NAME_REIMBURSEMENT),
  )

  const isDismissal = payrollCategory === PayrollCategory.Dismissal
  const paidTimeOff = Object.entries(formData.timeOff).map(([name, value]) => ({
    name,
    hours: value || '0',
    ...(isDismissal && formData.finalPayout[name] != null
      ? { finalPayoutUnusedHoursInput: formData.finalPayout[name] || '0' }
      : {}),
  }))

  return {
    employeeUuid: employeeCompensation?.employeeUuid,
    version: employeeCompensation?.version as string | undefined,
    excluded: employeeCompensation?.excluded,
    memo: employeeCompensation?.memo || undefined,
    ...(formData.paymentMethod ? { paymentMethod: formData.paymentMethod } : {}),
    hourlyCompensations,
    fixedCompensations,
    paidTimeOff,
    reimbursements: cleanupReimbursements(formData.reimbursements),
  }
}
