import { useTranslation } from 'react-i18next'
import { PayScheduleForm } from '../PayScheduleForm'
import type { PayScheduleDictionary } from './PayScheduleFlow'
import { BaseComponent, useBase, type BaseComponentInterface } from '@/components/Base'
import type { BaseComponentKeys } from '@/components/Base/Base'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useI18n } from '@/i18n'
import { useComponentDictionary } from '@/i18n/I18n'
import { pickNamespaceDictionary } from '@/i18n/pickNamespaceDictionary'

/**
 * Props for {@link PayScheduleCreateForm}.
 *
 * @alpha
 */
export interface PayScheduleCreateFormProps extends Omit<
  BaseComponentInterface<'Company.Management.PaySchedule'>,
  'dictionary'
> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Whether to render the Cancel action.
   *
   * @defaultValue `true`
   */
  showCancelButton?: boolean
  /** Translation overrides for this block; the AutoPilot dialog namespace is ignored here. */
  dictionary?: PayScheduleDictionary
}

/**
 * Form for creating a pay schedule.
 *
 * @remarks
 * Set `showCancelButton` to `false` when the form is the first screen a user lands on and there
 * is nothing for Cancel to return to.
 *
 * Requires the `managePaySchedules` unstable feature flag; mounting it without the flag throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/created` | The schedule was created | `{ paySchedule: PayScheduleShow }` |
 * | `CANCEL` | The Cancel action was used | — |
 *
 * @param props - See {@link PayScheduleCreateFormProps}.
 * @returns The pay schedule creation form.
 * @alpha
 */
export const PayScheduleCreateForm = ({
  companyId,
  showCancelButton = true,
  dictionary,
  ...props
}: PayScheduleCreateFormProps) => {
  useUnstableFeature('managePaySchedules', { throwIfDisabled: true })

  return (
    <BaseComponent {...props}>
      <Root companyId={companyId} showCancelButton={showCancelButton} dictionary={dictionary} />
    </BaseComponent>
  )
}

function Root({
  companyId,
  showCancelButton,
  dictionary,
}: Omit<PayScheduleCreateFormProps, BaseComponentKeys>) {
  useI18n('Company.Management.PaySchedule')
  useComponentDictionary(
    'Company.Management.PaySchedule',
    pickNamespaceDictionary(dictionary, 'Company.Management.PaySchedule'),
  )
  useI18n('Company.PaySchedule')
  const { t } = useTranslation('Company.Management.PaySchedule')
  const { onEvent } = useBase()

  return (
    <PayScheduleForm
      variant="management"
      copy={{
        anchorEndOfPayPeriodDescription: t('scheduleForm.anchorEndOfPayPeriodDescription'),
        payrollDeadline: t('scheduleForm.payrollDeadline'),
      }}
      companyId={companyId}
      showCancel={showCancelButton}
      onEvent={onEvent}
    />
  )
}
