import type { ComponentType } from 'react'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import type { PayrollUpdatePaymentMethod } from '@gusto/embedded-api/models/components/payrollupdate'
import type { NormalizedWorkweek } from './payrollEditEmployeeHelpers'
import {
  MAX_HOURS,
  MAX_REIMBURSEMENT_AMOUNT,
  type PayrollEditEmployeeErrorCodes,
} from './payrollEditEmployeeSchema'
import { TextInputField } from '@/components/Common/Fields/TextInputField/TextInputField'
import { useFieldErrorMessage } from '@/partner-hook-utils/form/useFieldErrorMessage'
import { RadioGroupHookField } from '@/partner-hook-utils/form/fields'
import type { RadioGroupHookFieldProps } from '@/partner-hook-utils/form/fields/RadioGroupHookField'
import type { HookFieldProps, ValidationMessages } from '@/partner-hook-utils/types'
import type { TextInputProps } from '@/components/Common/UI/TextInput/TextInputTypes'
import { PayrollCategory } from '@/components/Payroll/payrollTypes'
import { COMPENSATION_NAME_DOUBLE_OVERTIME, COMPENSATION_NAME_OVERTIME } from '@/shared/constants'
import { stripLeadingZeros } from '@/helpers/formattedStrings'

/**
 * Error codes an hours field can always produce: a negative value, the fixed
 * per-field cap, and the pay period's worked-hours cap.
 *
 * @public
 */
export type PayrollEditEmployeeHoursValidation = (typeof PayrollEditEmployeeErrorCodes)[
  'NEGATIVE_AMOUNT' | 'MAX_HOURS' | 'MAX_PAY_PERIOD_HOURS']

/**
 * Error code a workweek cell produces when its row is only partly filled.
 * Fires only while hours and earnings are split by workweek.
 *
 * @public
 */
export type PayrollEditEmployeeWorkweekValidation =
  typeof PayrollEditEmployeeErrorCodes.REQUIRED_WORKWEEK

/**
 * Error code an amount field (earnings, time off, final payout) produces for a
 * negative value.
 *
 * @public
 */
export type PayrollEditEmployeeAmountValidation =
  typeof PayrollEditEmployeeErrorCodes.NEGATIVE_AMOUNT

/**
 * Error codes the draft reimbursement amount can produce.
 *
 * @public
 */
export type PayrollEditEmployeeReimbursementAmountValidation =
  (typeof PayrollEditEmployeeErrorCodes)['REIMBURSEMENT_AMOUNT' | 'MAX_REIMBURSEMENT_AMOUNT']

/**
 * Presentation props accepted by a bound numeric field in the payroll editor.
 *
 * @remarks
 * The hook binds the react-hook-form `name`, forces `type="number"`, and
 * resolves the field's own validation message internally; the UI supplies copy
 * and layout props (label, adornments, `shouldVisuallyHideLabel`, required
 * state, `description`) and the error copy through `validationMessages`.
 *
 * @typeParam TErrorCode - Error codes the field can always produce; each needs copy.
 * @typeParam TOptionalErrorCode - Error codes the field produces only in some configurations.
 * @public
 */
export type PayrollEditEmployeeFieldProps<
  TErrorCode extends string = never,
  TOptionalErrorCode extends string = never,
> = Omit<
  TextInputProps,
  'name' | 'value' | 'onChange' | 'isInvalid' | 'type' | 'min' | 'errorMessage'
> & {
  /** Display copy keyed by validation error code. A code without copy renders the raw code. */
  validationMessages?: ValidationMessages<TErrorCode, TOptionalErrorCode>
}

/**
 * A numeric field component pre-bound by the hook to a specific form path.
 *
 * @typeParam TErrorCode - Error codes the field can always produce.
 * @typeParam TOptionalErrorCode - Error codes the field produces only in some configurations.
 * @public
 */
export type PayrollEditEmployeeFieldComponent<
  TErrorCode extends string = never,
  TOptionalErrorCode extends string = never,
> = ComponentType<PayrollEditEmployeeFieldProps<TErrorCode, TOptionalErrorCode>>

/**
 * Presentation props accepted by the bound payment-method field.
 *
 * @remarks
 * The hook binds the `name` and publishes the option values on
 * `fieldsMetadata.paymentMethod`; the UI passes `getOptionLabel` to translate
 * each {@link PayrollUpdatePaymentMethod} value, rather than passing `options`.
 *
 * @public
 */
export type PayrollEditEmployeePaymentMethodFieldProps = HookFieldProps<
  RadioGroupHookFieldProps<never, PayrollUpdatePaymentMethod>
>

/**
 * The payment-method radio field component pre-bound by the hook.
 *
 * @public
 */
export type PayrollEditEmployeePaymentMethodField =
  ComponentType<PayrollEditEmployeePaymentMethodFieldProps>

/**
 * One hours input within the hours section.
 *
 * @remarks
 * `key` is an opaque, stable React key. `jobUuid`, `name`, and (when the pay
 * period is multi-workweek) `workweekStart` are reach-in handles the UI uses to
 * group and label entries. When the section is a flat array, `workweekStart` is
 * omitted (single-workweek degenerate case); when it is a `Record` keyed by
 * workweek start, each entry carries its `workweekStart`.
 *
 * @public
 */
export interface HourEntry {
  /** Opaque, stable React key. */
  key: string
  /** The job this hours line belongs to. */
  jobUuid: string
  /** The compensation name (e.g. the API hours-compensation name). */
  name: string
  /** The workweek start date (`YYYY-MM-DD`) when the section is workweek-keyed. */
  workweekStart?: string
  /** Field component pre-bound to this entry's form path. */
  Field: PayrollEditEmployeeFieldComponent<
    PayrollEditEmployeeHoursValidation,
    PayrollEditEmployeeWorkweekValidation
  >
}

/**
 * One earning input, used by the additional-earnings section.
 *
 * @remarks
 * Same shape as {@link HourEntry}, except its `Field` produces only amount and
 * workweek errors. Whether an earning feeds the overtime (regular rate of pay)
 * calculation is decided by the hook, which sorts it into the
 * workweek-breakdown additional-earnings section or the flat other section.
 * The UI just renders whichever section an entry appears in.
 *
 * @public
 */
export type EarningEntry = Omit<HourEntry, 'Field'> & {
  /** Field component pre-bound to this entry's form path. */
  Field: PayrollEditEmployeeFieldComponent<
    PayrollEditEmployeeAmountValidation,
    PayrollEditEmployeeWorkweekValidation
  >
}

/**
 * One time-off or final-payout input.
 *
 * @remarks
 * Time off is never workweek-breakdown, so this section is always a flat array.
 *
 * @public
 */
export interface TimeOffEntry {
  /** Opaque, stable React key. */
  key: string
  /** The time-off policy compensation name. */
  name: string
  /** Field component pre-bound to this entry's form path. */
  Field: PayrollEditEmployeeFieldComponent<PayrollEditEmployeeAmountValidation>
  /**
   * The policy's remaining balance after the entered hours are subtracted,
   * recomputed live as the user edits. `null` when the policy has no tracked
   * accrual balance (e.g. final-payout rows). Feed it into the field's own
   * `description` to render it as the input's help text.
   */
  remaining: number | null
  /** Read-only approved request hours for this pay period; absent on final-payout rows. */
  approvedRequestHours?: number
}

/**
 * One entry in the flat `overtimeExcludedEarnings` section.
 *
 * @remarks
 * Intentionally opaque: `overtimeExcludedEarnings` collects earnings that are not overtime-affecting
 * and whose input type the partner does not need to reason about. Render each
 * entry's `Field` keyed by `key`; use `id` as a reach-in handle for labeling.
 *
 * @public
 */
export interface OtherEntry {
  /** Opaque, stable React key. */
  key: string
  /** Reach-in handle identifying the underlying earning (its compensation name). */
  id: string
  /** Field component pre-bound to this entry's form path. */
  Field: PayrollEditEmployeeFieldComponent<PayrollEditEmployeeAmountValidation>
}

/**
 * A single job's hours section.
 *
 * @remarks
 * An employee can hold multiple jobs, each with its own hourly lines. `hours` is
 * either a flat `Entry[]` (single-workweek, or an overtime-ineligible employee)
 * OR a `Record<workweekStart, Entry[]>` (multi-workweek and overtime-eligible).
 * The value type is the signal — array is flat, object is split by workweek; use
 * {@link isSplitByWorkweek} to discriminate. `title` is the job's display title
 * (entity data, not copy) for rendering a per-job heading. Earnings are not
 * job-scoped: they live in the employee-level `overtimeIncludedEarnings` and
 * `overtimeExcludedEarnings` sections on {@link PayrollEditEmployeeFields}.
 *
 * @public
 */
export interface JobFields {
  /** The job identifier. */
  jobUuid: string
  /** The job's display title, when available, for a per-job heading. */
  title?: string
  /**
   * Hours inputs for this job. Excludes Overtime/Double-overtime rows while
   * `data.withOvertime` is `false`.
   */
  hours: HourEntry[] | Record<string, HourEntry[]>
}

/**
 * Presentation props accepted by a bound reimbursement description (text) field.
 *
 * @remarks
 * The hook binds the react-hook-form `name` internally; the UI supplies copy and
 * layout props (label, placeholder, `shouldVisuallyHideLabel`).
 *
 * @public
 */
export type ReimbursementDescriptionFieldProps = Omit<
  TextInputProps,
  'name' | 'value' | 'onChange' | 'isInvalid' | 'type'
>

/**
 * The draft "add reimbursement" field group exposed on
 * `form.Fields.reimbursementDraft`.
 *
 * @remarks
 * A single in-progress row the UI reveals when the user starts adding a
 * reimbursement. `Description` and `Amount` bind to `reimbursementDraft.description`
 * / `reimbursementDraft.amount`. The UI shows them while `form.reimbursementDraft.isAdding`
 * is `true`, then calls `actions.saveReimbursement` (commits to the list) or
 * `actions.cancelReimbursement` (discards). Committed rows are rendered from
 * `data.reimbursements`, not from bound fields.
 *
 * @public
 */
export interface ReimbursementDraftFields {
  /** Description field pre-bound to the draft's form path. */
  Description: ComponentType<ReimbursementDescriptionFieldProps>
  /** Amount field pre-bound to the draft's form path. */
  Amount: PayrollEditEmployeeFieldComponent<PayrollEditEmployeeReimbursementAmountValidation>
}

/**
 * A committed reimbursement row for display in the consumer's table.
 *
 * @remarks
 * Exposed on `data.reimbursements`, seeded from the employee's existing
 * reimbursements and appended to as the user saves drafts. Display-only: the UI
 * renders `description`, `amount`, and the recurring/one-time `type`, plus a
 * remove control wired to `actions.removeReimbursement(index)`. `index` is the
 * row's position in the underlying form array (the removal handle); `uuid` is
 * present for rows that already exist server-side.
 *
 * @public
 */
export interface ReimbursementRow {
  /** Opaque, stable React key. */
  key: string
  /** The row's index in the reimbursements form array; pass to `removeReimbursement`. */
  index: number
  /** The reimbursement's server UUID, when it already exists. */
  uuid?: string
  /** The reimbursement description (may be blank; the UI supplies a fallback). */
  description: string
  /** The reimbursement amount as a decimal string. */
  amount: string
  /** Whether this reimbursement recurs. Recurring rows are managed outside payroll. */
  recurring: boolean
}

/**
 * The render-ready field collections exposed on `form.Fields`.
 *
 * @remarks
 * Hours are grouped under `jobs`, one entry per job, so multi-job employees
 * render correctly. All earnings and the remaining sections are employee-scoped
 * and stay top-level: `overtimeIncludedEarnings` (overtime-affecting) and
 * `overtimeExcludedEarnings` (non-overtime) each render as a single section spanning every
 * job, alongside time off, final payout, payment method, and reimbursements.
 *
 * @public
 */
export interface PayrollEditEmployeeFields {
  /** Per-job hours sections; one entry per job. */
  jobs: JobFields[]
  /**
   * Overtime-affecting earnings across all jobs, as a single employee-level
   * section. Flat `Entry[]` when unsplit, or `Record<workweekStart, Entry[]>`
   * when split by workweek; use {@link isSplitByWorkweek} to discriminate.
   */
  overtimeIncludedEarnings: EarningEntry[] | Record<string, EarningEntry[]>
  /** Non-overtime earnings (e.g. tips), always flat; opaque render entries. */
  overtimeExcludedEarnings: OtherEntry[]
  /** Time-off inputs (never workweek-breakdown). */
  timeOff: TimeOffEntry[]
  /** Final-payout inputs, present only for dismissal payrolls. */
  finalPayout?: TimeOffEntry[]
  /** Payment-method selector, present only when the employee has direct deposit set up. */
  paymentMethod?: PayrollEditEmployeePaymentMethodField
  /**
   * The draft "add reimbursement" field group, present only for itemized
   * (non-off-cycle) payrolls. Render while `form.reimbursementDraft.isAdding` is
   * `true`; committed rows come from `data.reimbursements`.
   */
  reimbursementDraft?: ReimbursementDraftFields
}

/**
 * Discriminates a workweek-breakdown section: `false` for the flat
 * (single-workweek) `Entry[]` form, `true` for the workweek-keyed
 * `Record<workweekStart, Entry[]>` form.
 *
 * @typeParam TEntry - The section's entry type.
 * @param section - A `form.Fields` section that may be flat or workweek-keyed.
 * @returns `true` when the section is keyed by workweek start date.
 * @public
 */
export function isSplitByWorkweek<TEntry>(
  section: TEntry[] | Record<string, TEntry[]>,
): section is Record<string, TEntry[]> {
  return !Array.isArray(section)
}

// ── Bound field factories ──────────────────────────────────────────────

function createNumberField<TErrorCode extends string, TOptionalErrorCode extends string = never>(
  name: string,
  max?: number,
  deps?: string[],
): PayrollEditEmployeeFieldComponent<TErrorCode, TOptionalErrorCode> {
  return function BoundNumberField({
    validationMessages,
    ...props
  }: PayrollEditEmployeeFieldProps<TErrorCode, TOptionalErrorCode>) {
    // The field resolves its own validation copy from its bound path, so the
    // consumer passes copy keyed by code and never reconstructs form paths.
    // name, type, min, max, transform, rules, and errorMessage are applied after
    // the spread so callers can't override the binding or the numeric contract
    // via custom props.
    const errorMessage = useFieldErrorMessage(name, validationMessages)
    return (
      <TextInputField
        {...props}
        name={name}
        type="number"
        min={0}
        max={max}
        transform={stripLeadingZeros}
        rules={{ deps }}
        errorMessage={errorMessage}
      />
    )
  }
}

function createPaymentMethodField(): PayrollEditEmployeePaymentMethodField {
  return function BoundPaymentMethodField(props: PayrollEditEmployeePaymentMethodFieldProps) {
    return (
      <RadioGroupHookField<never, PayrollUpdatePaymentMethod> {...props} name="paymentMethod" />
    )
  }
}

function createTextField(name: string): ComponentType<ReimbursementDescriptionFieldProps> {
  return function BoundTextField(props: ReimbursementDescriptionFieldProps) {
    return <TextInputField {...props} name={name} />
  }
}

/**
 * Builds the draft "add reimbursement" field group, binding its Description and
 * Amount fields to the `reimbursementDraft` form path.
 *
 * @returns The pre-bound draft field group for `form.Fields.reimbursementDraft`.
 * @internal
 */
export function createReimbursementDraftFields(): ReimbursementDraftFields {
  return {
    Description: createTextField('reimbursementDraft.description'),
    Amount: createNumberField<PayrollEditEmployeeReimbursementAmountValidation>(
      'reimbursementDraft.amount',
      MAX_REIMBURSEMENT_AMOUNT,
    ),
  }
}

// ── Builders ───────────────────────────────────────────────────────────

/** @internal */
export interface CreatePayrollEditEmployeeFieldsOptions {
  employeeCompensation: PayrollEmployeeCompensationsType | undefined
  /**
   * Fixed compensations to render, already merged with blank placeholders for
   * every company earning type (see `resolveEditableFixedCompensations`).
   */
  fixedCompensations: NonNullable<PayrollEmployeeCompensationsType['fixedCompensations']>
  workweeks: NormalizedWorkweek[]
  payrollCategory: PayrollCategory
  hasDirectDepositSetup: boolean
  /** Names of earning types included in the regular-rate-of-pay overtime calculation. */
  overtimeEarningNames: Set<string>
  /** Whether the employee is overtime-eligible (nonexempt family). Gates per-workweek splitting. */
  isOvertimeEligible: boolean
  /**
   * Gates per-workweek splitting
   * alongside `isOvertimeEligible`, and whether Overtime/Double-overtime rows
   * are included in `hours`.
   */
  withOvertime: boolean
  /** Job title lookup by job UUID, for per-job section headings. */
  jobTitlesByUuid: Map<string, string>
  /** Accrual balance by time-off policy name, for the remaining-balance display. */
  timeOffAccrualByName: Map<string, string>
}

/**
 * A time-off policy's remaining balance: its accrual balance minus the entered
 * hours. `null` when the policy has no tracked accrual balance (final-payout
 * rows). Shared by the field builder (seeding the initial value) and the hook
 * (recomputing it live as the user edits).
 *
 * @param accrualBalance - The policy's accrual balance, or `undefined` when untracked.
 * @param enteredHours - The currently entered hours for the policy.
 * @returns The remaining balance, or `null` when untracked.
 * @internal
 */
export function computeTimeOffRemaining(
  accrualBalance: string | undefined,
  enteredHours: string | null | undefined,
): number | null {
  if (accrualBalance == null) return null
  return parseFloat(accrualBalance) - (parseFloat(enteredHours ?? '') || 0)
}

type BreakdownEntry<TField> = Omit<HourEntry, 'Field'> & { Field: TField }

function buildBreakdownSection<TField>(
  compensations: Array<{ jobUuid?: string; name?: string }>,
  workweeks: NormalizedWorkweek[],
  pathPrefix: 'hours' | 'overtimeIncludedEarnings',
  isOvertimeEligible: boolean,
  withOvertime: boolean,
  createField: (name: string) => TField,
): Array<BreakdownEntry<TField>> | Record<string, Array<BreakdownEntry<TField>>> {
  const rows = compensations.filter(
    (compensation): compensation is { jobUuid: string; name: string } =>
      Boolean(compensation.jobUuid) && Boolean(compensation.name),
  )

  const toEntry = (
    row: { jobUuid: string; name: string },
    weekStart: string,
    includeWorkweek: boolean,
  ): BreakdownEntry<TField> => ({
    key: includeWorkweek ? `${row.jobUuid}:${row.name}:${weekStart}` : `${row.jobUuid}:${row.name}`,
    jobUuid: row.jobUuid,
    name: row.name,
    ...(includeWorkweek ? { workweekStart: weekStart } : {}),
    Field: createField(`${pathPrefix}.${row.jobUuid}.${row.name}.${weekStart}`),
  })

  // Split into per-workweek columns only for overtime-eligible employees while
  // `withOvertime` is on; workweek breakdowns exist solely to compute overtime
  // premiums, so an ineligible employee renders flat even on a multi-workweek
  // payroll, and an eligible one stays flat until `withOvertime` is set.
  if (workweeks.length > 1 && isOvertimeEligible && withOvertime) {
    const byWeek: Record<string, Array<BreakdownEntry<TField>>> = {}
    for (const workweek of workweeks) {
      byWeek[workweek.startDate] = rows.map(row => toEntry(row, workweek.startDate, true))
    }
    return byWeek
  }

  const weekStart = workweeks[0]?.startDate ?? ''
  return rows.map(row => toEntry(row, weekStart, false))
}

/**
 * Builds the render-ready {@link PayrollEditEmployeeFields} from the prepared
 * compensation.
 *
 * @remarks
 * Hours and overtime-affecting earnings are grouped per job into `jobs` (a job
 * appears if it has hourly lines or overtime-affecting earnings). Fixed
 * compensations are split by whether their earning type is included in the
 * regular-rate-of-pay overtime calculation (`overtimeEarningNames`): included
 * earnings become each job's additional earnings, the rest become the flat,
 * employee-level `overtimeExcludedEarnings` section. Time off comes from the paid-time-off list,
 * final payout is added only for dismissal payrolls, and the payment-method
 * selector appears only when direct deposit is set up.
 *
 * @param options - The prepared compensation, normalized workweeks, payroll category, direct-deposit flag, overtime earning names, eligibility, the `withOvertime` flag, job titles, and time-off accrual balances.
 * @returns The populated field collections.
 * @internal
 */
export function createPayrollEditEmployeeFields({
  employeeCompensation,
  fixedCompensations,
  workweeks,
  payrollCategory,
  hasDirectDepositSetup,
  overtimeEarningNames,
  isOvertimeEligible,
  withOvertime,
  jobTitlesByUuid,
  timeOffAccrualByName,
}: CreatePayrollEditEmployeeFieldsOptions): PayrollEditEmployeeFields {
  const hourlyCompensations = employeeCompensation?.hourlyCompensations ?? []
  const overtimeAffecting = fixedCompensations.filter(
    compensation => compensation.name != null && overtimeEarningNames.has(compensation.name),
  )
  const nonOvertime = fixedCompensations.filter(
    compensation => compensation.name == null || !overtimeEarningNames.has(compensation.name),
  )

  // A job appears if it has hourly lines or overtime-affecting earnings, in first
  // appearance order across those two sources.
  const jobUuids: string[] = []
  for (const compensation of [...hourlyCompensations, ...overtimeAffecting]) {
    if (compensation.jobUuid && !jobUuids.includes(compensation.jobUuid)) {
      jobUuids.push(compensation.jobUuid)
    }
  }

  const isOvertimeName = (name: string | null | undefined) =>
    name === COMPENSATION_NAME_OVERTIME || name === COMPENSATION_NAME_DOUBLE_OVERTIME

  const jobs: JobFields[] = jobUuids.map(jobUuid => {
    const jobHourlyCompensations = hourlyCompensations.filter(
      compensation => compensation.jobUuid === jobUuid,
    )
    // Overtime/Double-overtime rows stay out of `hours` entirely while
    // `withOvertime` is off — their underlying form values are untouched
    // (still whatever the prepared compensation carried), so hiding the row
    // can't lose or corrupt data. Driven by the single, employee-level flag —
    // no per-job hidden state.
    const visibleHourlyCompensations = withOvertime
      ? jobHourlyCompensations
      : jobHourlyCompensations.filter(compensation => !isOvertimeName(compensation.name))

    return {
      jobUuid,
      title: jobTitlesByUuid.get(jobUuid),
      hours: buildBreakdownSection(
        visibleHourlyCompensations,
        workweeks,
        'hours',
        isOvertimeEligible,
        withOvertime,
        name =>
          createNumberField<
            PayrollEditEmployeeHoursValidation,
            PayrollEditEmployeeWorkweekValidation
          >(name, MAX_HOURS, ['hours']),
      ),
    }
  })

  // Overtime-affecting earnings render as one employee-level section spanning
  // every job. Each entry keeps its per-job form path
  // (`overtimeIncludedEarnings.<jobUuid>.<name>`), so the flat section still binds and
  // submits per job.
  const overtimeIncludedEarnings = buildBreakdownSection(
    overtimeAffecting,
    workweeks,
    'overtimeIncludedEarnings',
    isOvertimeEligible,
    withOvertime,
    name =>
      createNumberField<PayrollEditEmployeeAmountValidation, PayrollEditEmployeeWorkweekValidation>(
        name,
      ),
  )

  const overtimeExcludedEarnings: OtherEntry[] = nonOvertime
    .filter(
      (compensation): compensation is { jobUuid: string; name: string } =>
        Boolean(compensation.jobUuid) && Boolean(compensation.name),
    )
    .map(compensation => ({
      key: `${compensation.jobUuid}:${compensation.name}`,
      id: compensation.name,
      Field: createNumberField<PayrollEditEmployeeAmountValidation>(
        `overtimeExcludedEarnings.${compensation.jobUuid}.${compensation.name}`,
      ),
    }))

  const timeOffRows = (employeeCompensation?.paidTimeOff ?? []).flatMap(entry =>
    entry.name ? [{ ...entry, name: entry.name }] : [],
  )
  const timeOff: TimeOffEntry[] = timeOffRows.map(entry => ({
    key: `timeOff:${entry.name}`,
    name: entry.name,
    Field: createNumberField<PayrollEditEmployeeAmountValidation>(`timeOff.${entry.name}`),
    // Seeded from the initial entered hours; the hook recomputes it live.
    remaining: computeTimeOffRemaining(timeOffAccrualByName.get(entry.name), entry.hours),
    approvedRequestHours: Number(entry.approvedRequestHours || 0),
  }))

  // Final-payout rows never show a remaining balance.
  const finalPayout =
    payrollCategory === PayrollCategory.Dismissal
      ? timeOffRows.map(entry => ({
          key: `finalPayout:${entry.name}`,
          name: entry.name,
          Field: createNumberField<PayrollEditEmployeeAmountValidation>(
            `finalPayout.${entry.name}`,
          ),
          remaining: null,
        }))
      : undefined

  return {
    jobs,
    overtimeIncludedEarnings,
    overtimeExcludedEarnings,
    timeOff,
    finalPayout,
    paymentMethod: hasDirectDepositSetup ? createPaymentMethodField() : undefined,
  }
}
