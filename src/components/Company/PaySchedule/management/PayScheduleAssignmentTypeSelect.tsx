import { useState } from 'react'
import { usePaySchedulesGetAssignmentsSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAssignments'
import { AssignmentTypeStep } from './PayScheduleAssignment/PayScheduleAssignmentSteps'
import { toSupportedType } from './PayScheduleAssignment/currentAssignment'
import type { SupportedAssignmentType } from './PayScheduleAssignment/usePayScheduleAssignment'
import { BaseComponent, useBase, type BaseComponentInterface } from '@/components/Base'
import type { BaseComponentKeys } from '@/components/Base/Base'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useI18n } from '@/i18n'
import { useComponentDictionary } from '@/i18n/I18n'

/**
 * Props for {@link PayScheduleAssignmentTypeSelect}.
 *
 * @alpha
 */
export interface PayScheduleAssignmentTypeSelectProps extends BaseComponentInterface<'Company.Management.PayScheduleAssignment'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * The assignment type selected when the screen opens. Defaults to the type of the company's
   * current assignment, or `single` when it has none.
   */
  defaultType?: SupportedAssignmentType
}

/**
 * First step of assigning employees to pay schedules: choosing how they are grouped.
 *
 * @remarks
 * Offers one schedule for everyone (`single`), separate schedules for hourly and salaried
 * employees (`hourly_salaried`), schedules by department (`by_department`), or individually
 * (`by_employee`). Departments and individual assignment are only offered when the company has
 * departments and employees the signed-in user can read.
 *
 * Requires the `managePaySchedules` unstable feature flag; mounting it without the flag throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/management/assignment/typeSelected` | The user continued with a type | `{ type: 'single' \| 'hourly_salaried' \| 'by_department' \| 'by_employee' }` |
 * | `paySchedule/management/assignment/cancel` | The user backed out | — |
 *
 * @param props - See {@link PayScheduleAssignmentTypeSelectProps}.
 * @returns The assignment type step.
 * @alpha
 */
export const PayScheduleAssignmentTypeSelect = ({
  companyId,
  defaultType,
  dictionary,
  ...props
}: PayScheduleAssignmentTypeSelectProps) => {
  useUnstableFeature('managePaySchedules', { throwIfDisabled: true })

  return (
    <BaseComponent {...props}>
      <Root companyId={companyId} defaultType={defaultType} dictionary={dictionary} />
    </BaseComponent>
  )
}

function Root({
  companyId,
  defaultType,
  dictionary,
}: Omit<PayScheduleAssignmentTypeSelectProps, BaseComponentKeys>) {
  useI18n('Company.Management.PayScheduleAssignment')
  useComponentDictionary('Company.Management.PayScheduleAssignment', dictionary)
  const { onEvent } = useBase()
  const { data } = usePaySchedulesGetAssignmentsSuspense({ companyId })

  /**
   * Freeze the type shown on open. Any mutation invalidates the whole SDK namespace, and a
   * refetched assignment would otherwise move the selection under the user.
   */
  const [initialType] = useState<SupportedAssignmentType>(
    () => defaultType ?? toSupportedType(data.payScheduleAssignment?.type) ?? 'single',
  )

  return <AssignmentTypeStep companyId={companyId} defaultType={initialType} onEvent={onEvent} />
}
