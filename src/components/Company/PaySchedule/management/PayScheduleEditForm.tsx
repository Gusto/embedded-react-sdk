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
 * Props for {@link PayScheduleEditForm}.
 *
 * @alpha
 */
export interface PayScheduleEditFormProps extends Omit<
  BaseComponentInterface<'Company.Management.PaySchedule'>,
  'dictionary'
> {
  /** The associated company identifier. */
  companyId: string
  /** The pay schedule to edit. */
  payScheduleId: string
  /** Translation overrides for this block; the AutoPilot dialog namespace is ignored here. */
  dictionary?: PayScheduleDictionary
}

/**
 * Form for editing an existing pay schedule.
 *
 * @remarks
 * Requires the `managePaySchedules` unstable feature flag; mounting it without the flag throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/updated` | The schedule was saved | Updated `PayScheduleShow` entity |
 * | `CANCEL` | The Cancel action was used | — |
 *
 * @param props - See {@link PayScheduleEditFormProps}.
 * @returns The pay schedule edit form.
 * @alpha
 */
export const PayScheduleEditForm = ({
  companyId,
  payScheduleId,
  dictionary,
  ...props
}: PayScheduleEditFormProps) => {
  useUnstableFeature('managePaySchedules', { throwIfDisabled: true })

  return (
    <BaseComponent {...props}>
      <Root companyId={companyId} payScheduleId={payScheduleId} dictionary={dictionary} />
    </BaseComponent>
  )
}

function Root({
  companyId,
  payScheduleId,
  dictionary,
}: Omit<PayScheduleEditFormProps, BaseComponentKeys>) {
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
      payScheduleId={payScheduleId}
      onEvent={onEvent}
    />
  )
}
