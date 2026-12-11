import { z } from 'zod'
import { WorkweekStartDay } from '@gusto/embedded-api/models/components/payschedulecreaterequest'
import {
  buildFormSchema,
  type RequiredFieldConfig,
  type OptionalFieldsToRequire,
} from '@/partner-hook-utils/form/buildFormSchema'
import { coerceNaN, coerceToISODate } from '@/partner-hook-utils/form/preprocessors'

// ── Error codes ────────────────────────────────────────────────────────

/**
 * Validation error codes emitted by {@link usePayScheduleForm} fields.
 *
 * @remarks
 * Use these as `validationMessages` keys on the corresponding `Fields.*` components.
 *
 * @public
 */
export const PayScheduleErrorCodes = {
  REQUIRED: 'REQUIRED',
  DAY_RANGE: 'DAY_RANGE',
} as const

/**
 * Union of validation error code strings emitted by the pay schedule form.
 *
 * @public
 */
export type PayScheduleErrorCode =
  (typeof PayScheduleErrorCodes)[keyof typeof PayScheduleErrorCodes]

// ── Field validators ───────────────────────────────────────────────────

const FREQUENCY_VALUES = ['Every week', 'Every other week', 'Twice per month', 'Monthly'] as const
/**
 * Pay schedule frequency values accepted by {@link usePayScheduleForm}.
 *
 * @public
 */
export type PayScheduleFrequency = (typeof FREQUENCY_VALUES)[number]

/**
 * Pay schedule workweek start day values accepted by {@link usePayScheduleForm}.
 *
 * @public
 */
export type PayScheduleWorkweekStartDay = WorkweekStartDay

const fieldValidators = {
  customName: z.string(),
  frequency: z.enum(FREQUENCY_VALUES),
  customTwicePerMonth: z.string(),
  anchorPayDate: z.preprocess(coerceToISODate, z.iso.date().nullable()),
  anchorEndOfPayPeriod: z.preprocess(coerceToISODate, z.iso.date().nullable()),
  firstPayPeriodPayDay: z.preprocess(coerceNaN(0), z.number()),
  secondPayPeriodPayDay: z.preprocess(coerceNaN(0), z.number()),
  firstPayPeriodEndDay: z.preprocess(coerceNaN(0), z.number().int()),
  secondPayPeriodEndDay: z.preprocess(coerceNaN(0), z.number().int()),
  workweekStartDay: z.enum(WorkweekStartDay).nullable(),
}

/**
 * Union of field names managed by the pay schedule form.
 *
 * @public
 */
export type PayScheduleField = keyof typeof fieldValidators

/**
 * Shape of the values managed by the pay schedule form.
 *
 * @public
 * @interface
 */
export type PayScheduleFormData = {
  [K in keyof typeof fieldValidators]: z.infer<(typeof fieldValidators)[K]>
}
/** @internal */
export type PayScheduleFormOutputs = PayScheduleFormData

// ── Required fields config ─────────────────────────────────────────────

function needsCustomTwicePerMonth(data: PayScheduleFormData): boolean {
  return data.frequency === 'Twice per month'
}

function needsFirstPayPeriodPayDay(data: PayScheduleFormData): boolean {
  const freq = data.frequency
  const custom = data.customTwicePerMonth
  return freq === 'Monthly' || (freq === 'Twice per month' && custom === 'custom')
}

function needsSecondPayPeriodPayDay(data: PayScheduleFormData): boolean {
  const freq = data.frequency
  const custom = data.customTwicePerMonth
  return freq === 'Twice per month' && custom === 'custom'
}

const requiredFieldsConfig = {
  customTwicePerMonth: needsCustomTwicePerMonth,
  firstPayPeriodPayDay: needsFirstPayPeriodPayDay,
  secondPayPeriodPayDay: needsSecondPayPeriodPayDay,
  anchorPayDate: 'create',
  anchorEndOfPayPeriod: 'create',
  firstPayPeriodEndDay: 'never',
  secondPayPeriodEndDay: 'never',
  workweekStartDay: 'never',
} satisfies RequiredFieldConfig<typeof fieldValidators>

/**
 * coerceNaN(0) maps empty inputs to 0, which `isEmpty` does not catch
 * (it only recognizes undefined/null/blank-string). This superRefine
 * enforces the 1–31 range when the field is applicable, which also
 * rejects the 0 sentinel from empty inputs.
 */
function validateDayRanges(data: PayScheduleFormData, ctx: z.RefinementCtx) {
  for (const field of ['firstPayPeriodEndDay', 'secondPayPeriodEndDay'] as const) {
    if (data[field] < 0 || data[field] > 31) {
      ctx.addIssue({ code: 'custom', path: [field], message: PayScheduleErrorCodes.DAY_RANGE })
    }
  }
  if (
    needsFirstPayPeriodPayDay(data) &&
    (data.firstPayPeriodPayDay < 1 || data.firstPayPeriodPayDay > 31)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['firstPayPeriodPayDay'],
      message:
        data.firstPayPeriodPayDay < 1
          ? PayScheduleErrorCodes.REQUIRED
          : PayScheduleErrorCodes.DAY_RANGE,
    })
  }
  if (
    needsSecondPayPeriodPayDay(data) &&
    (data.secondPayPeriodPayDay < 1 || data.secondPayPeriodPayDay > 31)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['secondPayPeriodPayDay'],
      message:
        data.secondPayPeriodPayDay < 1
          ? PayScheduleErrorCodes.REQUIRED
          : PayScheduleErrorCodes.DAY_RANGE,
    })
  }
}

// ── Schema factory ─────────────────────────────────────────────────────

/**
 * Configuration for promoting optional pay schedule fields to required in a given mode.
 *
 * @remarks
 * Only fields that are optional by default can be promoted:
 * `customTwicePerMonth`, the pay-day fields, anchor dates, and `workweekStartDay`.
 * Period-end days are optional pass-through values without Field components and cannot be promoted.
 *
 * @public
 */
export type PayScheduleOptionalFieldsToRequire = OptionalFieldsToRequire<
  Omit<typeof requiredFieldsConfig, 'firstPayPeriodEndDay' | 'secondPayPeriodEndDay'>
>

/** @internal */
interface PayScheduleSchemaOptions {
  mode?: 'create' | 'update'
  optionalFieldsToRequire?: PayScheduleOptionalFieldsToRequire
}

/** @internal */
export function createPayScheduleSchema(options: PayScheduleSchemaOptions = {}) {
  const { mode = 'create', optionalFieldsToRequire } = options

  return buildFormSchema(fieldValidators, {
    requiredFieldsConfig,
    requiredErrorCode: PayScheduleErrorCodes.REQUIRED,
    mode,
    optionalFieldsToRequire,
    superRefine: validateDayRanges,
  })
}
