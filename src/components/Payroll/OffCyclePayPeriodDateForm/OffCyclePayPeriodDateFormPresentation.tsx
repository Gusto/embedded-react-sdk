import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { OffCyclePayPeriodDateFormData } from './OffCyclePayPeriodDateFormTypes'
import styles from './OffCyclePayPeriodDateFormPresentation.module.scss'
import { useI18n } from '@/i18n'
import { CheckboxField, DatePickerField } from '@/components/Common'
import { isBankBusinessDay } from '@/helpers/bankBusinessDays'

/** @internal */
export interface OffCyclePayPeriodDateFormPresentationProps {
  /** Earliest payment date the API accepts for direct deposit (Pacific time, bank business days). */
  minCheckDate: Date
  /** Earliest selectable payment date when the payroll is check-only (today in Pacific time). */
  minCheckOnlyDate: Date
  /** Latest selectable date for start date, end date, and payment date (1 year from today). */
  maxDate: Date
  /** Earliest selectable start/end date for the pay period (1 year before today). */
  minPayPeriodDate: Date
}

/** @internal */
export function OffCyclePayPeriodDateFormPresentation({
  minCheckDate,
  minCheckOnlyDate,
  maxDate,
  minPayPeriodDate,
}: OffCyclePayPeriodDateFormPresentationProps) {
  useI18n('Payroll.OffCyclePayPeriodDateForm')
  const { t } = useTranslation('Payroll.OffCyclePayPeriodDateForm')

  const { control } = useFormContext<OffCyclePayPeriodDateFormData>()
  const isCheckOnly = useWatch({ control, name: 'isCheckOnly' })

  // Mirrors the resolver's own `isCheckOnly ? today : minCheckDate` so the picker and the
  // validation agree. Without a minDate the rule existed only as a submit-time error, and
  // legacy gws-flows disables invalid dates in the picker (SDK-1274). Checking "check-only"
  // has to widen the bound back to today, live.
  const checkDateMinimum = isCheckOnly ? minCheckOnlyDate : minCheckDate
  const isCheckDateDisabled = isCheckOnly ? (date: Date) => !isBankBusinessDay(date) : undefined

  return (
    <div className={styles.root}>
      <div className={styles.dateFields}>
        <DatePickerField
          name="startDate"
          label={t('startDateLabel')}
          isRequired
          minDate={minPayPeriodDate}
          maxDate={maxDate}
        />
        <DatePickerField
          name="endDate"
          label={t('endDateLabel')}
          isRequired
          minDate={minPayPeriodDate}
          maxDate={maxDate}
        />
      </div>

      <div className={styles.checkDateField}>
        <DatePickerField
          name="checkDate"
          label={t('checkDateLabel')}
          description={t('checkDateDescription')}
          isRequired
          minDate={checkDateMinimum}
          maxDate={maxDate}
          isDateDisabled={isCheckDateDisabled}
        />
      </div>

      <CheckboxField
        name="isCheckOnly"
        label={t('checkOnlyLabel')}
        description={t('checkOnlyDescription')}
        rules={{ deps: ['checkDate'] }}
      />
    </div>
  )
}
