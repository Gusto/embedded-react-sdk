import { useMemo } from 'react'
import type { ComponentType } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import type { UseFormProps } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import type { PaySchedulePreviewPayPeriod } from '@gusto/embedded-api/models/components/payschedulepreviewpayperiod'
import { WorkweekStartDay } from '@gusto/embedded-api/models/components/payschedulecreaterequest'
import { usePaySchedulesGet } from '@gusto/embedded-api/react-query/paySchedulesGet'
import { usePaySchedulesGetPreview } from '@gusto/embedded-api/react-query/paySchedulesGetPreview'
import { usePaySchedulesCreateMutation } from '@gusto/embedded-api/react-query/paySchedulesCreate'
import { usePaySchedulesUpdateMutation } from '@gusto/embedded-api/react-query/paySchedulesUpdate'
import { usePaymentConfigsGet } from '@gusto/embedded-api/react-query/paymentConfigsGet'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import {
  createPayScheduleSchema,
  type PayScheduleOptionalFieldsToRequire,
  type PayScheduleFormData,
  type PayScheduleFormOutputs,
  type PayScheduleFrequency,
  type PayScheduleWorkweekStartDay,
} from './payScheduleSchema'
import {
  CustomNameField,
  FrequencyField,
  CustomTwicePerMonthField,
  AnchorPayDateField,
  AnchorEndOfPayPeriodField,
  FirstPayPeriodPayDayField,
  SecondPayPeriodPayDayField,
  WorkweekStartDayField,
} from './fields'
import type {
  CustomNameFieldProps,
  FrequencyFieldProps,
  CustomTwicePerMonthFieldProps,
  AnchorPayDateFieldProps,
  AnchorEndOfPayPeriodFieldProps,
  FirstPayPeriodPayDayFieldProps,
  SecondPayPeriodPayDayFieldProps,
  WorkweekStartDayFieldProps,
} from './fields'
import { getPayScheduleDayFields } from './payScheduleRequest'
import { useDeriveFieldsMetadata } from '@/partner-hook-utils/form/useDeriveFieldsMetadata'
import { useHookFormInternals } from '@/partner-hook-utils/form/useHookFormInternals'
import { createGetFormSubmissionValues } from '@/partner-hook-utils/form/getFormSubmissionValues'
import { withOptions } from '@/partner-hook-utils/form/withOptions'
import { composeErrorHandler } from '@/partner-hook-utils/composeErrorHandler'
import type {
  BaseFormHookReady,
  FieldMetadata,
  FieldsMetadata,
  HookLoadingResult,
  HookSubmitResult,
} from '@/partner-hook-utils/types'
import { useBaseSubmit } from '@/components/Base/useBaseSubmit'
import { parsePaymentSpeedDays } from '@/hooks/useCompanyPaymentSpeed'
import { formatDateToStringDate } from '@/helpers/dateFormatting'
import { useInternalSetting } from '@/contexts/InternalSettingsProvider/useInternalSetting'
import { ensureRequired } from '@/helpers/ensureRequired'

export type { PayScheduleOptionalFieldsToRequire } from './payScheduleSchema'

/**
 * Configuration options for {@link usePayScheduleForm}.
 *
 * @remarks
 * Presence or absence of `payScheduleId` selects between update and create mode.
 *
 * @public
 */
export interface UsePayScheduleFormProps {
  /** UUID of the company that owns the pay schedule. */
  companyId: string
  /**
   * When set, loads that pay schedule and updates it on submit. When omitted,
   * the form is in create mode and creates a new schedule on submit.
   */
  payScheduleId?: string
  /** Override fields that are optional on a given mode to be required. See `PayScheduleOptionalFieldsToRequire`. */
  optionalFieldsToRequire?: PayScheduleOptionalFieldsToRequire
  /**
   * Pre-fill form values, including separate pay days and flexible semimonthly
   * period-end days. Server data takes precedence on update.
   */
  defaultValues?: Partial<PayScheduleFormData>
  /** Passed through to react-hook-form. Defaults to `'onSubmit'`. */
  validationMode?: UseFormProps['mode']
  /** Auto-focus the first invalid field on submit. Set to `false` when using `composeSubmitHandler` so submit-time focus is coordinated across multiple forms. Defaults to `true`. */
  shouldFocusError?: boolean
}

/**
 * Pre-bound field components exposed on `usePayScheduleForm().form.Fields`.
 *
 * @remarks
 * `CustomTwicePerMonth`, `FirstPayPeriodPayDay`, and `SecondPayPeriodPayDay` are conditionally `undefined` based
 * on the selected frequency and twice-per-month strategy — always null-check them
 * before rendering.
 *
 * @public
 */
export interface PayScheduleFormFields {
  /** Bound to `customName`. Display name text input. Always available. */
  CustomName: ComponentType<CustomNameFieldProps>
  /** Bound to `frequency`. Frequency selector. Always available. */
  Frequency: ComponentType<FrequencyFieldProps>
  /** Bound to `customTwicePerMonth`. Twice-per-month strategy radio group. Only available when frequency is `'Twice per month'`. */
  CustomTwicePerMonth: ComponentType<CustomTwicePerMonthFieldProps> | undefined
  /** Bound to `anchorPayDate`. First pay date picker. Always available. */
  AnchorPayDate: ComponentType<AnchorPayDateFieldProps>
  /** Bound to `anchorEndOfPayPeriod`. First pay period end date picker. Always available. */
  AnchorEndOfPayPeriod: ComponentType<AnchorEndOfPayPeriodFieldProps>
  /** Bound to `firstPayPeriodPayDay`. First-pay-day-of-month number input. Available when frequency is `'Monthly'`, or `'Twice per month'` with `'custom'` strategy. */
  FirstPayPeriodPayDay: ComponentType<FirstPayPeriodPayDayFieldProps> | undefined
  /** Bound to `secondPayPeriodPayDay`. Last-pay-day-of-month number input. Available when frequency is `'Twice per month'` with `'custom'` strategy. */
  SecondPayPeriodPayDay: ComponentType<SecondPayPeriodPayDayFieldProps> | undefined
  /**
   * Bound to `workweekStartDay`. Workweek start day selector, used for overtime calculations. */
  WorkweekStartDay: ComponentType<WorkweekStartDayFieldProps> | undefined
}

/**
 * Ready-state shape returned by {@link usePayScheduleForm} once data has loaded.
 *
 * @remarks
 * Discriminated by `isLoading: false`. Extends {@link BaseFormHookReady} with the
 * pay-schedule-specific `data`, `status`, `actions`, and `form.Fields` shape.
 *
 * @public
 */
export interface UsePayScheduleFormReady extends BaseFormHookReady<
  PayScheduleFieldsMetadata,
  PayScheduleFormData,
  PayScheduleFormFields
> {
  /** Static entity data resolved from the API. */
  data: {
    /** The pay schedule loaded for update; `null` in create mode. */
    paySchedule: PayScheduleShow | null
    /** Upcoming pay periods previewed from current form values; `null` until the anchor date fields are complete. */
    payPeriodPreview: PaySchedulePreviewPayPeriod[] | null
    /** `true` while the pay period preview request is in flight. */
    payPreviewLoading: boolean
    /** Business days the company needs to process payroll, derived from payment configs; `null` if unavailable. */
    paymentSpeedDays: number | null
  }
  /** Reactive status flags. */
  status: {
    /** `true` while the create or update mutation is in flight. */
    isPending: boolean
    /** Whether the form is creating a new schedule or updating an existing one. */
    mode: 'create' | 'update'
  }
  /** Available actions. */
  actions: {
    /** Validates the form and dispatches the create or update mutation. Returns the saved schedule, or `undefined` if validation failed. */
    onSubmit: () => Promise<HookSubmitResult<PayScheduleShow> | undefined>
  }
}

const FREQUENCY_OPTIONS: Array<{ value: PayScheduleFrequency; label: string }> = [
  { value: 'Every week', label: 'Every week' },
  { value: 'Every other week', label: 'Every other week' },
  { value: 'Twice per month', label: 'Twice per month' },
  { value: 'Monthly', label: 'Monthly' },
]

const FREQUENCY_ENTRIES: PayScheduleFrequency[] = FREQUENCY_OPTIONS.map(o => o.value)

const TWICE_PER_MONTH_OPTIONS = [
  { value: '1st15th', label: '15th and Last day of the month' },
  { value: 'custom', label: 'Custom' },
]

const TWICE_PER_MONTH_ENTRIES = TWICE_PER_MONTH_OPTIONS.map(o => o.value)

const WORKWEEK_START_DAY_ENTRIES: PayScheduleWorkweekStartDay[] = Object.values(WorkweekStartDay)

const WORKWEEK_START_DAY_OPTIONS: Array<{ value: PayScheduleWorkweekStartDay; label: string }> =
  WORKWEEK_START_DAY_ENTRIES.map(value => ({ value, label: value }))

function formatWatchedDate(value: unknown): string {
  if (value instanceof Date) return formatDateToStringDate(value) || ''
  if (typeof value === 'string' && value) return value
  return ''
}

function deriveCustomTwicePerMonth(
  frequency: string | undefined,
  firstPayPeriodPayDay: number | undefined,
  secondPayPeriodPayDay: number | undefined,
): string {
  if (frequency !== 'Twice per month') return ''
  if (firstPayPeriodPayDay === 15 && secondPayPeriodPayDay === 31) return '1st15th'
  // Only pre-select 'custom' when there are real day values to represent (e.g.
  // editing an existing custom schedule). With no day basis, leave the radio
  // unselected so its required validation prompts an explicit choice rather
  // than silently forcing empty firstPayPeriodPayDay/secondPayPeriodPayDay fields into a required state.
  if (firstPayPeriodPayDay != null && secondPayPeriodPayDay != null) return 'custom'
  return ''
}

/** @internal */
function buildPayScheduleFieldsMetadata(base: Record<keyof PayScheduleFormData, FieldMetadata>) {
  return {
    customName: base.customName,
    frequency: withOptions<PayScheduleFrequency>(
      base.frequency,
      FREQUENCY_OPTIONS,
      FREQUENCY_ENTRIES,
    ),
    customTwicePerMonth: withOptions<string>(
      base.customTwicePerMonth,
      TWICE_PER_MONTH_OPTIONS,
      TWICE_PER_MONTH_ENTRIES,
    ),
    anchorPayDate: base.anchorPayDate,
    anchorEndOfPayPeriod: base.anchorEndOfPayPeriod,
    firstPayPeriodPayDay: base.firstPayPeriodPayDay,
    secondPayPeriodPayDay: base.secondPayPeriodPayDay,
    firstPayPeriodEndDay: base.firstPayPeriodEndDay,
    secondPayPeriodEndDay: base.secondPayPeriodEndDay,
    workweekStartDay: withOptions<PayScheduleWorkweekStartDay>(
      base.workweekStartDay,
      WORKWEEK_START_DAY_OPTIONS,
      WORKWEEK_START_DAY_ENTRIES,
    ),
  } satisfies FieldsMetadata
}

/**
 * Form hook for creating or updating a company pay schedule.
 *
 * @remarks
 * When `payScheduleId` is supplied the hook loads that schedule and issues an
 * update on submit; when omitted it operates in create mode. While both anchor
 * date fields are filled in, the hook fetches a live pay period calendar
 * preview exposed on `data.payPeriodPreview`. `data.paymentSpeedDays` reflects
 * the company's payment configuration and is useful for surfacing UI hints
 * about how far ahead the first pay date must be.
 *
 * ### Upgrade to API 2026-12-01
 *
 * The following public names are removed without compatibility aliases:
 *
 * | Removed name | Replacement |
 * | --- | --- |
 * | `defaultValues.day1` | `defaultValues.firstPayPeriodPayDay` |
 * | `defaultValues.day2` | `defaultValues.secondPayPeriodPayDay` |
 * | `form.Fields.Day1` | `form.Fields.FirstPayPeriodPayDay` |
 * | `form.Fields.Day2` | `form.Fields.SecondPayPeriodPayDay` |
 * | `form.fieldsMetadata.day1` | `form.fieldsMetadata.firstPayPeriodPayDay` |
 * | `form.fieldsMetadata.day2` | `form.fieldsMetadata.secondPayPeriodPayDay` |
 * | `Day1FieldProps` | `FirstPayPeriodPayDayFieldProps` |
 * | `Day2FieldProps` | `SecondPayPeriodPayDayFieldProps` |
 *
 * Apply these renames to `PayScheduleFormData`, `PayScheduleField`,
 * `PayScheduleDefaultValues`, `optionalFieldsToRequire`, and saved form defaults.
 * Monthly schedules expose the first pay-day Field; custom semimonthly schedules
 * expose both. Check that a conditional Field exists before rendering it. The
 * existing 15th-and-last-day preset remains available.
 *
 * ### Configure pay days and period-end days
 *
 * `firstPayPeriodPayDay` and `secondPayPeriodPayDay` specify when employees are
 * paid. Newly supported `firstPayPeriodEndDay` and `secondPayPeriodEndDay` specify
 * which work dates each flexible semimonthly payroll period covers. They are
 * separate settings, not replacements for `day1` and `day2`. All four values are
 * recurring days of the month from 1 to 31; 31 means the last day of the month.
 * `anchorEndOfPayPeriod` remains a specific calendar date, not a recurring day.
 *
 * Supply both period-end days through public `defaultValues` to configure a
 * flexible semimonthly schedule. For example, pay days 5/20 and period-end days
 * 31/15 remain four independent values through preview and save. Existing saved
 * values are loaded automatically and take precedence over defaults on update.
 * Leave period-end days unspecified for a regular semimonthly schedule.
 *
 * Period-end days have no pre-bound Field components and cannot be promoted
 * through `optionalFieldsToRequire`; this release adds configuration through the
 * hook, without adding a period-end editor to the SDK components. Switching to
 * Monthly omits both period-end days and the second pay day; weekly frequencies
 * omit all four recurring day fields.
 *
 * ### Update direct API requests
 *
 * If you construct requests directly, replace `day_1` and `day_2` with
 * `first_pay_period_pay_day` and `second_pay_period_pay_day`. Flexible schedules
 * additionally use `first_pay_period_end_day` and `second_pay_period_end_day`.
 * The generated client uses the corresponding camelCase names. December rejects
 * legacy fields even when null. Omit unspecified values on partial updates;
 * never copy pay-day values into saved period-end settings.
 *
 * After upgrading, verify monthly and semimonthly defaults, preview and save,
 * and preservation of existing flexible period boundaries. Existing-schedule
 * previews include the schedule UUID and expose failures in `errorHandling`.
 *
 * @param props - See {@link UsePayScheduleFormProps}.
 * @returns A {@link HookLoadingResult} while loading, or a {@link UsePayScheduleFormReady} once ready.
 * @public
 *
 * @example
 * Configure separate semimonthly pay days and period-end days:
 *
 * ```tsx
 * import { usePayScheduleForm } from '@gusto/embedded-react-sdk'
 *
 * export function useFlexibleSchedule(companyId: string) {
 *   return usePayScheduleForm({
 *     companyId,
 *     defaultValues: {
 *       frequency: 'Twice per month',
 *       customTwicePerMonth: 'custom',
 *       firstPayPeriodPayDay: 5,
 *       secondPayPeriodPayDay: 20,
 *       firstPayPeriodEndDay: 31,
 *       secondPayPeriodEndDay: 15,
 *     },
 *   })
 * }
 * ```
 *
 * @example
 * Render the available fields:
 *
 * ```tsx
 * import {
 *   usePayScheduleForm,
 *   SDKFormProvider,
 *   type UsePayScheduleFormReady,
 * } from '@gusto/embedded-react-sdk'
 *
 * export function PaySchedulePage({ companyId }: { companyId: string }) {
 *   const paySchedule = usePayScheduleForm({ companyId })
 *
 *   if (paySchedule.isLoading) return <div>Loading...</div>
 *
 *   return <PayScheduleFormReady paySchedule={paySchedule} />
 * }
 *
 * function PayScheduleFormReady({ paySchedule }: { paySchedule: UsePayScheduleFormReady }) {
 *   const { Fields } = paySchedule.form
 *
 *   return (
 *     <SDKFormProvider formHookResult={paySchedule}>
 *       <form
 *         onSubmit={e => {
 *           e.preventDefault()
 *           void paySchedule.actions.onSubmit()
 *         }}
 *       >
 *         <Fields.CustomName label="Name" validationMessages={{ REQUIRED: 'Name is required' }} />
 *         <Fields.Frequency
 *           label="Frequency"
 *           placeholder="Select a frequency"
 *           validationMessages={{ REQUIRED: 'Frequency is required' }}
 *         />
 *         {Fields.CustomTwicePerMonth && <Fields.CustomTwicePerMonth label="Frequency Options" />}
 *         <Fields.AnchorPayDate label="First pay date" validationMessages={{ REQUIRED: 'Required' }} />
 *         <Fields.AnchorEndOfPayPeriod label="First pay period end" validationMessages={{ REQUIRED: 'Required' }} />
 *         {Fields.FirstPayPeriodPayDay && (
 *           <Fields.FirstPayPeriodPayDay
 *             label="First pay day of the month"
 *             validationMessages={{ REQUIRED: 'Required', DAY_RANGE: 'Must be 1–31' }}
 *           />
 *         )}
 *         {Fields.SecondPayPeriodPayDay && (
 *           <Fields.SecondPayPeriodPayDay
 *             label="Last pay day of the month"
 *             validationMessages={{ REQUIRED: 'Required', DAY_RANGE: 'Must be 1–31' }}
 *           />
 *         )}
 *         <button type="submit" disabled={paySchedule.status.isPending}>Save</button>
 *       </form>
 *     </SDKFormProvider>
 *   )
 * }
 * ```
 */
export function usePayScheduleForm({
  companyId,
  payScheduleId,
  optionalFieldsToRequire,
  defaultValues: partnerDefaults,
  validationMode = 'onSubmit',
  shouldFocusError = true,
}: UsePayScheduleFormProps): HookLoadingResult | UsePayScheduleFormReady {
  const isLegacyPayrollCompensation = useInternalSetting('legacyPayrollCompensation')
  const isWorkweekStartDayEnabled = !isLegacyPayrollCompensation
  const payScheduleQuery = usePaySchedulesGet(
    { companyId, payScheduleId: payScheduleId ?? '' },
    { enabled: !!payScheduleId },
  )

  const paymentConfigsQuery = usePaymentConfigsGet({ companyUuid: companyId })

  const currentPaySchedule = payScheduleQuery.data?.payScheduleShow ?? null
  const paymentSpeed = paymentConfigsQuery.data?.paymentConfigs?.paymentSpeed
  const paymentSpeedDays = parsePaymentSpeedDays(paymentSpeed)

  const isCreateMode = !currentPaySchedule
  const mode = isCreateMode ? 'create' : 'update'

  const [schema, metadataConfig] = useMemo(
    () => createPayScheduleSchema({ mode, optionalFieldsToRequire }),
    [mode, optionalFieldsToRequire],
  )

  const resolvedDefaults: PayScheduleFormData = {
    customName: currentPaySchedule?.customName ?? partnerDefaults?.customName ?? '',
    frequency: (currentPaySchedule?.frequency ??
      partnerDefaults?.frequency ??
      'Every week') as PayScheduleFrequency,
    customTwicePerMonth: deriveCustomTwicePerMonth(
      currentPaySchedule?.frequency ?? partnerDefaults?.frequency,
      currentPaySchedule?.firstPayPeriodPayDay ??
        partnerDefaults?.firstPayPeriodPayDay ??
        undefined,
      currentPaySchedule?.secondPayPeriodPayDay ??
        partnerDefaults?.secondPayPeriodPayDay ??
        undefined,
    ),
    anchorPayDate:
      currentPaySchedule?.anchorPayDate?.toString() ?? partnerDefaults?.anchorPayDate ?? null,
    anchorEndOfPayPeriod:
      currentPaySchedule?.anchorEndOfPayPeriod?.toString() ??
      partnerDefaults?.anchorEndOfPayPeriod ??
      null,
    firstPayPeriodPayDay:
      currentPaySchedule?.firstPayPeriodPayDay ?? partnerDefaults?.firstPayPeriodPayDay ?? NaN,
    secondPayPeriodPayDay:
      currentPaySchedule?.secondPayPeriodPayDay ?? partnerDefaults?.secondPayPeriodPayDay ?? NaN,
    firstPayPeriodEndDay:
      currentPaySchedule?.firstPayPeriodEndDay ?? partnerDefaults?.firstPayPeriodEndDay ?? NaN,
    secondPayPeriodEndDay:
      currentPaySchedule?.secondPayPeriodEndDay ?? partnerDefaults?.secondPayPeriodEndDay ?? NaN,
    workweekStartDay:
      currentPaySchedule?.workweekStartDay ?? partnerDefaults?.workweekStartDay ?? null,
  }

  const formMethods = useForm<PayScheduleFormData, unknown, PayScheduleFormOutputs>({
    resolver: zodResolver(schema),
    mode: validationMode,
    shouldFocusError,
    defaultValues: resolvedDefaults,
    values: resolvedDefaults,
    resetOptions: { keepDirtyValues: true },
  })

  const watchedFrequency = useWatch({ control: formMethods.control, name: 'frequency' })
  const watchedCustomTwicePerMonth = useWatch({
    control: formMethods.control,
    name: 'customTwicePerMonth',
  })
  const watchedAnchorPayDate = useWatch({ control: formMethods.control, name: 'anchorPayDate' })
  const watchedAnchorEndOfPayPeriod = useWatch({
    control: formMethods.control,
    name: 'anchorEndOfPayPeriod',
  })
  const watchedFirstPayPeriodPayDay = useWatch({
    control: formMethods.control,
    name: 'firstPayPeriodPayDay',
  })
  const watchedSecondPayPeriodPayDay = useWatch({
    control: formMethods.control,
    name: 'secondPayPeriodPayDay',
  })

  const firstPayPeriodEndDay = useWatch({
    control: formMethods.control,
    name: 'firstPayPeriodEndDay',
  })
  const secondPayPeriodEndDay = useWatch({
    control: formMethods.control,
    name: 'secondPayPeriodEndDay',
  })

  const formattedAnchorPayDate = formatWatchedDate(watchedAnchorPayDate)
  const formattedAnchorEndOfPayPeriod = formatWatchedDate(watchedAnchorEndOfPayPeriod)

  const showCustomTwicePerMonth = watchedFrequency === 'Twice per month'
  const showFirstPayPeriodPayDay =
    watchedFrequency === 'Monthly' ||
    (watchedFrequency === 'Twice per month' && watchedCustomTwicePerMonth === 'custom')
  const showSecondPayPeriodPayDay =
    watchedFrequency === 'Twice per month' && watchedCustomTwicePerMonth === 'custom'

  const dayFields = getPayScheduleDayFields({
    frequency: watchedFrequency,
    customTwicePerMonth: watchedCustomTwicePerMonth,
    firstPayPeriodPayDay: watchedFirstPayPeriodPayDay,
    secondPayPeriodPayDay: watchedSecondPayPeriodPayDay,
    firstPayPeriodEndDay,
    secondPayPeriodEndDay,
  })
  const previewEnabled = Boolean(
    formattedAnchorPayDate &&
    formattedAnchorEndOfPayPeriod &&
    (!(watchedFrequency === 'Monthly' || showCustomTwicePerMonth) ||
      dayFields.firstPayPeriodPayDay) &&
    (!showCustomTwicePerMonth || (watchedCustomTwicePerMonth && dayFields.secondPayPeriodPayDay)),
  )

  const previewQuery = usePaySchedulesGetPreview(
    {
      companyId,
      payScheduleUuid: currentPaySchedule?.uuid,
      frequency: watchedFrequency,
      anchorPayDate: formattedAnchorPayDate ? new RFCDate(formattedAnchorPayDate) : RFCDate.today(),
      anchorEndOfPayPeriod: formattedAnchorEndOfPayPeriod
        ? new RFCDate(formattedAnchorEndOfPayPeriod)
        : RFCDate.today(),
      ...dayFields,
    },
    { enabled: previewEnabled },
  )

  const payPeriodPreview: PaySchedulePreviewPayPeriod[] | undefined =
    previewQuery.data?.paySchedulePreview?.payPeriods
  const payPreviewLoading = previewQuery.isLoading && previewEnabled

  const createPayScheduleMutation = usePaySchedulesCreateMutation()
  const updatePayScheduleMutation = usePaySchedulesUpdateMutation()

  const isPending = createPayScheduleMutation.isPending || updatePayScheduleMutation.isPending

  const {
    baseSubmitHandler,
    error: submitError,
    setError: setSubmitError,
  } = useBaseSubmit('PayScheduleForm')

  const queries = payScheduleId ? [payScheduleQuery, paymentConfigsQuery] : [paymentConfigsQuery]
  if (previewEnabled) queries.push(previewQuery)
  const errorHandling = composeErrorHandler(queries, { submitError, setSubmitError })

  const baseMetadata = useDeriveFieldsMetadata(metadataConfig, formMethods.control)
  const fieldsMetadata = buildPayScheduleFieldsMetadata(baseMetadata)

  const onSubmit = async (): Promise<HookSubmitResult<PayScheduleShow> | undefined> => {
    let submitResult: HookSubmitResult<PayScheduleShow> | undefined

    await new Promise<void>(resolve => {
      void formMethods.handleSubmit(
        async (data: PayScheduleFormOutputs) => {
          await baseSubmitHandler(data, async payload => {
            const anchorPayDate = payload.anchorPayDate ?? ''
            const anchorEndOfPayPeriod = payload.anchorEndOfPayPeriod ?? ''

            if (isCreateMode) {
              const result = await createPayScheduleMutation.mutateAsync({
                request: {
                  companyId,
                  payScheduleCreateRequest: {
                    frequency: payload.frequency,
                    anchorPayDate: new RFCDate(anchorPayDate),
                    anchorEndOfPayPeriod: new RFCDate(anchorEndOfPayPeriod),
                    customName: payload.customName,
                    ...getPayScheduleDayFields(payload),
                    workweekStartDay: isWorkweekStartDayEnabled
                      ? (payload.workweekStartDay ?? undefined)
                      : undefined,
                  },
                },
              })

              if (result.payScheduleShow) {
                submitResult = { mode: 'create', data: result.payScheduleShow }
              }
            } else {
              const result = await updatePayScheduleMutation.mutateAsync({
                request: {
                  payScheduleId: currentPaySchedule.uuid,
                  companyId,
                  payScheduleUpdateRequest: {
                    frequency: payload.frequency,
                    ...(anchorPayDate && { anchorPayDate: new RFCDate(anchorPayDate) }),
                    ...(anchorEndOfPayPeriod && {
                      anchorEndOfPayPeriod: new RFCDate(anchorEndOfPayPeriod),
                    }),
                    customName: payload.customName,
                    ...getPayScheduleDayFields(payload),
                    workweekStartDay: isWorkweekStartDayEnabled
                      ? (payload.workweekStartDay ?? undefined)
                      : undefined,
                    version: ensureRequired(currentPaySchedule.version),
                  },
                },
              })

              if (result.payScheduleShow) {
                submitResult = { mode: 'update', data: result.payScheduleShow }
              }
            }
          })
          resolve()
        },
        () => {
          resolve()
        },
      )()
    })

    return submitResult
  }

  const hookFormInternals = useHookFormInternals(formMethods)

  const isDataLoading =
    paymentConfigsQuery.isLoading || (payScheduleId ? payScheduleQuery.isLoading : false)

  if (isDataLoading) {
    return { isLoading: true as const, errorHandling }
  }

  return {
    isLoading: false as const,
    data: {
      paySchedule: currentPaySchedule,
      payPeriodPreview: payPeriodPreview ?? null,
      payPreviewLoading,
      paymentSpeedDays,
    },
    status: {
      isPending,
      mode: isCreateMode ? ('create' as const) : ('update' as const),
    },
    actions: { onSubmit },
    errorHandling,
    form: {
      Fields: {
        CustomName: CustomNameField,
        Frequency: FrequencyField,
        CustomTwicePerMonth: showCustomTwicePerMonth ? CustomTwicePerMonthField : undefined,
        AnchorPayDate: AnchorPayDateField,
        AnchorEndOfPayPeriod: AnchorEndOfPayPeriodField,
        FirstPayPeriodPayDay: showFirstPayPeriodPayDay ? FirstPayPeriodPayDayField : undefined,
        SecondPayPeriodPayDay: showSecondPayPeriodPayDay ? SecondPayPeriodPayDayField : undefined,
        WorkweekStartDay: isWorkweekStartDayEnabled ? WorkweekStartDayField : undefined,
      },
      fieldsMetadata,
      hookFormInternals,
      getFormSubmissionValues: createGetFormSubmissionValues(formMethods, schema),
    },
  }
}

/**
 * Discriminated union returned by {@link usePayScheduleForm}.
 *
 * @public
 */
export type UsePayScheduleFormResult = HookLoadingResult | UsePayScheduleFormReady
/**
 * Type of `form.fieldsMetadata` returned by {@link usePayScheduleForm}.
 *
 * @public
 */
export type PayScheduleFieldsMetadata = ReturnType<typeof buildPayScheduleFieldsMetadata>
