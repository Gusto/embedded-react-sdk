import { useState } from 'react'
import { createMachine } from 'robot3'
import { usePaySchedulesGetAllSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAll'
import type { PayScheduleFormData } from '../shared/usePayScheduleForm/payScheduleSchema'
import { payScheduleStateMachine } from './payScheduleStateMachine'
import type { PayScheduleContextInterface } from './PayScheduleComponents'
import { PayScheduleFormContextual, PayScheduleListContextual } from './PayScheduleComponents'
import type { BaseComponentInterface } from '@/components/Base'
import { BaseComponent, useBase } from '@/components/Base'
import type { BaseComponentKeys } from '@/components/Base/Base'
import { useI18n } from '@/i18n'
import { useComponentDictionary } from '@/i18n/I18n'
import { Flow } from '@/components/Flow/Flow'
import type { RequireAtLeastOne } from '@/types/Helpers'

/**
 * The full set of fields that may be pre-filled on the {@link PaySchedule} create form.
 *
 * @public
 */
export type PayScheduleDefaultFields = {
  [
    K in keyof Pick<
      PayScheduleFormData,
      | 'anchorPayDate'
      | 'anchorEndOfPayPeriod'
      | 'day1'
      | 'day2'
      | 'customName'
      | 'frequency'
      | 'workweekStartDay'
    >
  ]: NonNullable<PayScheduleFormData[K]>
}

/**
 * Default values for the {@link PaySchedule} form fields. Server data for an existing pay schedule
 * takes precedence over these defaults when editing.
 *
 * @public
 */
export type PayScheduleDefaultValues = RequireAtLeastOne<Partial<PayScheduleDefaultFields>>

/**
 * Props for the {@link PaySchedule} component.
 *
 * @public
 */
export interface PayScheduleProps extends BaseComponentInterface<'Company.PaySchedule'> {
  /** Identifier of the company whose pay schedules are managed. */
  companyId: string
  /** Default values used to pre-fill the create form. Ignored fields not listed in {@link PayScheduleDefaultValues}. */
  defaultValues?: PayScheduleDefaultValues
}

/**
 * Manages a company's pay schedules, including listing existing schedules and creating or editing one.
 *
 * @remarks
 * Renders the schedule list when at least one pay schedule exists and the create form otherwise.
 * Emits the following events through `onEvent`:
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/created` | A new pay schedule was created | The created pay schedule entity |
 * | `paySchedule/updated` | An existing pay schedule was updated | The updated pay schedule entity |
 *
 * @param props - {@link PayScheduleProps} plus the standard base component props.
 * @returns The pay schedule list or form depending on whether any schedules exist.
 * @public
 */
export const PaySchedule = ({
  companyId,
  defaultValues,
  dictionary,
  ...props
}: PayScheduleProps) => {
  return (
    <BaseComponent {...props}>
      <Root companyId={companyId} defaultValues={defaultValues} dictionary={dictionary} />
    </BaseComponent>
  )
}

function Root({ companyId, defaultValues, dictionary }: Omit<PayScheduleProps, BaseComponentKeys>) {
  useI18n('Company.PaySchedule')
  useComponentDictionary('Company.PaySchedule', dictionary)
  const { onEvent } = useBase()
  const { data: paySchedules } = usePaySchedulesGetAllSuspense({ companyId })
  const hasSchedules = (paySchedules.payScheduleShowResponse?.length ?? 0) > 0

  // Remount and reset all state if companyId ever changes.
  return (
    <PayScheduleMachine
      key={companyId}
      companyId={companyId}
      defaultValues={defaultValues}
      hasSchedules={hasSchedules}
      onEvent={onEvent}
    />
  )
}

interface PayScheduleMachineProps extends Pick<PayScheduleProps, 'companyId' | 'defaultValues'> {
  hasSchedules: boolean
  onEvent: ReturnType<typeof useBase>['onEvent']
}

function PayScheduleMachine({
  companyId,
  defaultValues,
  hasSchedules,
  onEvent,
}: PayScheduleMachineProps) {
  // Built once via a lazy useState initializer, with the routing decision frozen to what was on
  // file at mount. Recomputing it after a later refetch (e.g. once the first schedule is
  // created) would rebuild the machine and restart the flow.
  const [machine] = useState(() =>
    createMachine(
      hasSchedules ? 'listSchedules' : 'addSchedule',
      payScheduleStateMachine,
      (initialContext: PayScheduleContextInterface) => ({
        ...initialContext,
        component: hasSchedules ? PayScheduleListContextual : PayScheduleFormContextual,
        companyId,
        defaultValues,
      }),
    ),
  )

  return <Flow machine={machine} onEvent={onEvent} />
}
