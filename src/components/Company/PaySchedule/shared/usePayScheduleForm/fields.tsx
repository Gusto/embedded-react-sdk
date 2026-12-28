import type {
  PayScheduleErrorCodes,
  PayScheduleFrequency,
  PayScheduleWorkweekStartDay,
} from './payScheduleSchema'
import type { TextInputHookFieldProps } from '@/partner-hook-utils/form/fields/TextInputHookField'
import type { SelectHookFieldProps } from '@/partner-hook-utils/form/fields/SelectHookField'
import type { RadioGroupHookFieldProps } from '@/partner-hook-utils/form/fields/RadioGroupHookField'
import type { DatePickerHookFieldProps } from '@/partner-hook-utils/form/fields/DatePickerHookField'
import type { NumberInputHookFieldProps } from '@/partner-hook-utils/form/fields/NumberInputHookField'
import {
  TextInputHookField,
  SelectHookField,
  RadioGroupHookField,
  DatePickerHookField,
  NumberInputHookField,
} from '@/partner-hook-utils/form/fields'
import type { HookFieldProps } from '@/partner-hook-utils/types'

/**
 * The required-field error code produced by {@link usePayScheduleForm} fields that only emit `REQUIRED`.
 *
 * @remarks
 * Used as the `validationMessages` key for the custom name, frequency, anchor
 * pay date, and anchor end-of-pay-period fields. See {@link PayScheduleErrorCodes}.
 *
 * @public
 */
export type RequiredValidation = typeof PayScheduleErrorCodes.REQUIRED

/**
 * Validation error codes emitted by the `firstPayPeriodPayDay` and `secondPayPeriodPayDay` fields of {@link usePayScheduleForm}.
 *
 * @remarks
 * Use these as keys in `validationMessages` on `Fields.FirstPayPeriodPayDay` and `Fields.SecondPayPeriodPayDay`.
 * See {@link PayScheduleErrorCodes}.
 *
 * @public
 */
export type DayValidation = (typeof PayScheduleErrorCodes)['REQUIRED' | 'DAY_RANGE']

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.CustomName` component.
 *
 * @public
 */
export type CustomNameFieldProps = HookFieldProps<TextInputHookFieldProps<RequiredValidation>>

/** @internal */
export function CustomNameField(props: CustomNameFieldProps) {
  return <TextInputHookField {...props} name="customName" />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.Frequency` component.
 *
 * @public
 */
export type FrequencyFieldProps = HookFieldProps<
  SelectHookFieldProps<RequiredValidation, PayScheduleFrequency>
>

/** @internal */
export function FrequencyField(props: FrequencyFieldProps) {
  return <SelectHookField {...props} name="frequency" />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.CustomTwicePerMonth` component.
 *
 * @public
 */
export type CustomTwicePerMonthFieldProps = HookFieldProps<
  RadioGroupHookFieldProps<RequiredValidation, string>
>

/** @internal */
export function CustomTwicePerMonthField(props: CustomTwicePerMonthFieldProps) {
  return <RadioGroupHookField {...props} name="customTwicePerMonth" />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.AnchorPayDate` component.
 *
 * @public
 */
export type AnchorPayDateFieldProps = HookFieldProps<DatePickerHookFieldProps<RequiredValidation>>

/** @internal */
export function AnchorPayDateField(props: AnchorPayDateFieldProps) {
  return <DatePickerHookField {...props} name="anchorPayDate" />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.AnchorEndOfPayPeriod` component.
 *
 * @public
 */
export type AnchorEndOfPayPeriodFieldProps = HookFieldProps<
  DatePickerHookFieldProps<RequiredValidation>
>

/** @internal */
export function AnchorEndOfPayPeriodField(props: AnchorEndOfPayPeriodFieldProps) {
  return <DatePickerHookField {...props} name="anchorEndOfPayPeriod" />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.FirstPayPeriodPayDay` component.
 *
 * @public
 */
export type FirstPayPeriodPayDayFieldProps = HookFieldProps<
  NumberInputHookFieldProps<DayValidation>
>

/** @internal */
export function FirstPayPeriodPayDayField(props: FirstPayPeriodPayDayFieldProps) {
  return <NumberInputHookField {...props} name="firstPayPeriodPayDay" min={1} max={31} />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.SecondPayPeriodPayDay` component.
 *
 * @public
 */
export type SecondPayPeriodPayDayFieldProps = HookFieldProps<
  NumberInputHookFieldProps<DayValidation>
>

/** @internal */
export function SecondPayPeriodPayDayField(props: SecondPayPeriodPayDayFieldProps) {
  return <NumberInputHookField {...props} name="secondPayPeriodPayDay" min={1} max={31} />
}

/**
 * Props accepted by {@link usePayScheduleForm}'s `Fields.WorkweekStartDay` component.
 *
 * @public
 */
export type WorkweekStartDayFieldProps = HookFieldProps<
  SelectHookFieldProps<never, PayScheduleWorkweekStartDay>
>

/** @internal */
export function WorkweekStartDayField(props: WorkweekStartDayFieldProps) {
  return <SelectHookField {...props} name="workweekStartDay" />
}
