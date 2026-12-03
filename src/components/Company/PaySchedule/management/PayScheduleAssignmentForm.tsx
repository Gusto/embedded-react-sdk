import { useState } from 'react'
import { usePaySchedulesGetAssignmentsSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAssignments'
import {
  toAssignmentSelection,
  type AssignmentSelection,
} from './PayScheduleAssignment/assignmentSelection'
import { toDefaultValues, toSupportedType } from './PayScheduleAssignment/currentAssignment'
import {
  AssignmentReviewStep,
  AssignmentScheduleStep,
} from './PayScheduleAssignment/PayScheduleAssignmentSteps'
import type {
  PayScheduleAssignmentDefaultValues,
  SupportedAssignmentType,
} from './PayScheduleAssignment/usePayScheduleAssignment'
import { BaseComponent, useBase, type BaseComponentInterface } from '@/components/Base'
import type { BaseComponentKeys } from '@/components/Base/Base'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useI18n } from '@/i18n'
import { useComponentDictionary } from '@/i18n/I18n'
import { componentEvents } from '@/shared/constants'

/**
 * Props for {@link PayScheduleAssignmentForm}.
 *
 * @alpha
 */
export interface PayScheduleAssignmentFormProps extends BaseComponentInterface<'Company.Management.PayScheduleAssignment'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * How employees are grouped. Defaults to the type of the company's current assignment, or
   * `single` when it has none.
   */
  assignmentType?: SupportedAssignmentType
  /**
   * Schedule picks the form opens with. Defaults to the company's current picks when
   * `assignmentType` matches the type already in effect, and to empty otherwise.
   */
  defaultValues?: PayScheduleAssignmentDefaultValues
}

/**
 * Picks the pay schedule for each group of employees, then reviews and submits the assignment.
 *
 * @remarks
 * Opens on choosing schedules for `assignmentType`, then continues to a review of the employees
 * and transition payrolls affected before submitting. Back on the review returns to choosing
 * schedules. A selection where every group got the same schedule is submitted as `single`.
 * Employee assignment requires employee and compensation read access and excludes terminated,
 * historical, incomplete-onboarding, and missing-compensation employees.
 *
 * Adding a pay schedule happens outside this block: `paySchedule/create` carries the current picks
 * so they can be passed back as `defaultValues` after the schedule exists. Refreshing during
 * review lands back on choosing schedules.
 *
 * Requires the `managePaySchedules` unstable feature flag; mounting it without the flag throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/management/assignment/scheduleSelected` | The user continued to review with their picks | The picks for the assignment type |
 * | `paySchedule/create` | The user chose to add a new pay schedule | The current picks plus `assignmentType` |
 * | `paySchedule/management/assignment/back` | The user went back from choosing schedules | The current picks |
 * | `paySchedule/management/assignment/assigned` | The assignment was submitted successfully | The submitted selection (`type` plus its schedule uuids) and `employeeChanges: PayScheduleAssignmentEmployeeChange[]` |
 *
 * @param props - See {@link PayScheduleAssignmentFormProps}.
 * @returns The assignment form.
 * @alpha
 */
export const PayScheduleAssignmentForm = ({
  companyId,
  assignmentType,
  defaultValues,
  dictionary,
  ...props
}: PayScheduleAssignmentFormProps) => {
  useUnstableFeature('managePaySchedules', { throwIfDisabled: true })

  return (
    <BaseComponent {...props}>
      <Root
        companyId={companyId}
        assignmentType={assignmentType}
        defaultValues={defaultValues}
        dictionary={dictionary}
      />
    </BaseComponent>
  )
}

function Root({
  companyId,
  assignmentType,
  defaultValues,
  dictionary,
}: Omit<PayScheduleAssignmentFormProps, BaseComponentKeys>) {
  useI18n('Company.Management.PayScheduleAssignment')
  useComponentDictionary('Company.Management.PayScheduleAssignment', dictionary)
  const { onEvent } = useBase()
  const { data } = usePaySchedulesGetAssignmentsSuspense({ companyId })

  /**
   * Freeze what the form opened with. Submitting invalidates the whole SDK namespace, so the
   * current assignment refetches mid-submit; recomputing the type or picks from it would
   * re-seat the form on its first step.
   */
  const [{ type, picks }] = useState(() => {
    const resolvedType =
      assignmentType ?? toSupportedType(data.payScheduleAssignment?.type) ?? 'single'
    return {
      type: resolvedType,
      picks: defaultValues ?? toDefaultValues(data.payScheduleAssignment, resolvedType),
    }
  })
  const [draft, setDraft] = useState<PayScheduleAssignmentDefaultValues>(picks)
  const [selection, setSelection] = useState<AssignmentSelection | null>(null)

  const handleContinue = (picks: PayScheduleAssignmentDefaultValues) => {
    const nextDraft = { ...draft, ...picks }
    setDraft(nextDraft)
    setSelection(toAssignmentSelection(type, nextDraft))
    onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_SCHEDULE_SELECTED, picks)
  }

  if (selection) {
    return (
      <AssignmentReviewStep
        companyId={companyId}
        assignment={selection}
        onBack={() => {
          setSelection(null)
        }}
      />
    )
  }

  return (
    <AssignmentScheduleStep
      companyId={companyId}
      assignmentType={type}
      defaultValues={draft}
      onEvent={onEvent}
      onContinue={handleContinue}
    />
  )
}
