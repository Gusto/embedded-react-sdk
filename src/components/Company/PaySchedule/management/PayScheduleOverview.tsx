import { useState } from 'react'
import { useDepartmentsGetAllSuspense } from '@gusto/embedded-api/react-query/departmentsGetAll'
import { useTranslation } from 'react-i18next'
import type { PayScheduleAssignment } from '@gusto/embedded-api/models/components/payscheduleassignment'
import { usePaySchedulesGetAllSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAll'
import { usePaySchedulesGetAssignmentsSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAssignments'
import { PayScheduleAssignmentType } from '@gusto/embedded-api/models/components/payscheduleassignment'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import { PayScheduleEmployeeOverviewPresentation } from './PayScheduleEmployeeOverviewPresentation'
import { useAssignableEmployeesSuspense } from './PayScheduleAssignment/useAssignableEmployees'
import { getCompanyDepartments } from './PayScheduleAssignment/departmentAccess'
import {
  PayScheduleDepartmentOverviewPresentation,
  type PayScheduleDepartmentRow,
} from './PayScheduleDepartmentOverviewPresentation'
import { PayScheduleOverviewPresentation } from './PayScheduleOverviewPresentation'
import type { PayScheduleCompensationRow } from './PayScheduleCompensationOverviewPresentation'
import { PayScheduleCompensationOverviewPresentation } from './PayScheduleCompensationOverviewPresentation'
import type { PayScheduleDictionary } from './PayScheduleFlow'
import { AutoPilotDialog } from './AutoPilotDialog'
import { componentEvents, type EventType } from '@/shared/constants'
import type { OnEventType } from '@/components/Base/useBase'
import { BaseComponent, useBase, type BaseComponentInterface } from '@/components/Base'
import type { BaseComponentKeys } from '@/components/Base/Base'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useI18n } from '@/i18n'
import { useComponentDictionary } from '@/i18n/I18n'
import { pickNamespaceDictionary } from '@/i18n/pickNamespaceDictionary'
import { ensureRequired } from '@/helpers/ensureRequired'

interface PayScheduleOverviewContentProps {
  companyId: string
  onEvent: OnEventType<EventType, unknown>
  onEditAutoPilot: (schedule: PayScheduleShow) => void
  enableAutoPilot?: boolean
  enableMultipleSchedules?: boolean
}

function PayScheduleOverviewContent({
  companyId,
  onEvent,
  onEditAutoPilot: editAutoPilot,
  enableAutoPilot,
  enableMultipleSchedules,
}: PayScheduleOverviewContentProps) {
  const { data: paySchedules } = usePaySchedulesGetAllSuspense({ companyId })
  const { data: assignments } = usePaySchedulesGetAssignmentsSuspense({ companyId })
  const schedules = paySchedules.payScheduleShowResponse ?? []
  const assignment = assignments.payScheduleAssignment

  const editSchedule = (schedule: PayScheduleShow) => {
    onEvent(componentEvents.PAY_SCHEDULE_UPDATE, { uuid: schedule.uuid })
  }
  const manageAssignment = () => {
    onEvent(componentEvents.PAY_SCHEDULE_MANAGE_ASSIGNMENT)
  }

  if (assignment?.type === PayScheduleAssignmentType.ByEmployee) {
    return (
      <PayScheduleEmployeeOverview
        companyId={companyId}
        assignment={assignment}
        schedules={schedules}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
        onEditSchedule={editSchedule}
        onManageAssignment={manageAssignment}
        onEditAutoPilot={editAutoPilot}
      />
    )
  }

  if (assignment?.type === PayScheduleAssignmentType.ByDepartment) {
    return (
      <PayScheduleDepartmentOverview
        companyId={companyId}
        assignment={assignment}
        schedules={schedules}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
        onEditSchedule={editSchedule}
        onManageAssignment={manageAssignment}
        onEditAutoPilot={editAutoPilot}
      />
    )
  }

  if (assignment?.type === PayScheduleAssignmentType.HourlySalaried) {
    /**
     * A uuid the assignment references but `paySchedulesGetAll` doesn't return has no schedule
     * to name, edit, or hand to the AutoPilot dialog, so its row is dropped rather than
     * rendered half-populated.
     */
    const rows = (
      [
        { compensationType: 'salaried', uuid: assignment.salariedPayScheduleUuid },
        { compensationType: 'hourly', uuid: assignment.hourlyPayScheduleUuid },
      ] as const
    ).flatMap<PayScheduleCompensationRow>(({ compensationType, uuid }) => {
      const schedule = schedules.find(s => s.uuid === uuid)
      return schedule ? [{ compensationType, schedule }] : []
    })

    return (
      <PayScheduleCompensationOverviewPresentation
        rows={rows}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
        onEditSchedule={editSchedule}
        onManageAssignment={manageAssignment}
        onEditAutoPilot={editAutoPilot}
      />
    )
  }

  /**
   * Prefer the schedule with employees assigned to it over an unassigned leftover — relevant
   * if enableMultipleSchedules was previously on and is now off, leaving more than one schedule
   * behind. PayScheduleFlow only routes here once it's confirmed at least one schedule exists.
   */
  const schedule = ensureRequired(schedules.find(s => s.active) ?? schedules[0])

  return (
    <PayScheduleOverviewPresentation
      schedule={schedule}
      enableAutoPilot={enableAutoPilot}
      enableMultipleSchedules={enableMultipleSchedules}
      onEditSchedule={() => {
        editSchedule(schedule)
      }}
      onManageAssignment={manageAssignment}
      onEditAutoPilot={() => {
        editAutoPilot(schedule)
      }}
    />
  )
}

function PayScheduleDepartmentOverview({
  companyId,
  assignment,
  schedules,
  ...props
}: {
  companyId: string
  assignment: PayScheduleAssignment
  schedules: PayScheduleShow[]
} & Omit<React.ComponentProps<typeof PayScheduleDepartmentOverviewPresentation>, 'rows'>) {
  const { data } = useDepartmentsGetAllSuspense({ companyUuid: companyId })
  const { t } = useTranslation('Company.Management.PaySchedule')
  const rows = getCompanyDepartments(data.departmentList).flatMap<PayScheduleDepartmentRow>(
    department => {
      const uuid =
        assignment.departments?.find(selection => selection.departmentUuid === department.uuid)
          ?.payScheduleUuid ?? assignment.defaultPayScheduleUuid
      const schedule = schedules.find(schedule => schedule.uuid === uuid)
      return schedule
        ? [{ departmentName: department.title ?? t('unnamedDepartment'), schedule }]
        : []
    },
  )
  const defaultSchedule = schedules.find(
    schedule => schedule.uuid === assignment.defaultPayScheduleUuid,
  )
  if (defaultSchedule)
    rows.push({ departmentName: t('uncategorizedEmployees'), schedule: defaultSchedule })
  return <PayScheduleDepartmentOverviewPresentation rows={rows} {...props} />
}

function PayScheduleEmployeeOverview({
  companyId,
  assignment,
  schedules,
  ...props
}: {
  companyId: string
  assignment: PayScheduleAssignment
  schedules: PayScheduleShow[]
} & Omit<React.ComponentProps<typeof PayScheduleEmployeeOverviewPresentation>, 'rows'>) {
  const roster = useAssignableEmployeesSuspense(companyId)
  if (roster.accessDenied)
    return <PayScheduleEmployeeOverviewPresentation rows={[]} accessDenied {...props} />
  const counts = new Map<string, number>()
  for (const employee of roster.employees) {
    const uuid =
      assignment.employees?.find(entry => entry.employeeUuid === employee.uuid)?.payScheduleUuid ??
      assignment.defaultPayScheduleUuid
    if (uuid) counts.set(uuid, (counts.get(uuid) ?? 0) + 1)
  }
  const rows = schedules.flatMap(schedule => {
    const employeeCount = counts.get(schedule.uuid) ?? 0
    return employeeCount > 0 ? [{ schedule, employeeCount }] : []
  })
  return <PayScheduleEmployeeOverviewPresentation rows={rows} {...props} />
}

/**
 * Props for {@link PayScheduleOverview}.
 *
 * @alpha
 */
export interface PayScheduleOverviewProps extends Omit<
  BaseComponentInterface<'Company.Management.PaySchedule'>,
  'dictionary'
> {
  /** The associated company identifier. */
  companyId: string
  /** Adds the AutoPilot row and its Edit action. */
  enableAutoPilot?: boolean
  /** Adds the Manage action that opens employee assignment. */
  enableMultipleSchedules?: boolean
  /** Translation overrides for this block and the AutoPilot dialog it opens. */
  dictionary?: PayScheduleDictionary
}

/**
 * A company's pay schedules, how employees are assigned to them, and the actions to change either.
 *
 * @remarks
 * Shows one schedule, or the schedules grouped by compensation type, department or employee,
 * depending on how the company's employees are assigned. The AutoPilot dialog opens in place
 * from the AutoPilot row's Edit action, so it needs no routing. Every other action only emits an
 * event; the surrounding flow decides what to show next.
 *
 * Requires the `managePaySchedules` unstable feature flag; mounting it without the flag throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `paySchedule/update` | A schedule's Edit action was used | `{ uuid: string }` |
 * | `paySchedule/management/manageAssignment` | The Manage action was used | — |
 * | `paySchedule/management/autoPilotEdit` | An AutoPilot Edit action was used and the dialog opened | `{ schedule: PayScheduleShow }` |
 * | `paySchedule/management/autoPilotEnabled` | AutoPilot was enabled from the dialog | Updated `PayScheduleShow` entity |
 * | `paySchedule/management/autoPilotDisabled` | AutoPilot was disabled from the dialog | Updated `PayScheduleShow` entity |
 * | `paySchedule/management/autoPilotDismissed` | The dialog was closed without a change | — |
 *
 * @param props - See {@link PayScheduleOverviewProps}.
 * @returns The pay schedule overview.
 * @alpha
 */
export const PayScheduleOverview = ({
  companyId,
  enableAutoPilot,
  enableMultipleSchedules,
  dictionary,
  ...props
}: PayScheduleOverviewProps) => {
  useUnstableFeature('managePaySchedules', { throwIfDisabled: true })

  return (
    <BaseComponent {...props}>
      <Root
        companyId={companyId}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
        dictionary={dictionary}
      />
    </BaseComponent>
  )
}

function Root({
  companyId,
  enableAutoPilot,
  enableMultipleSchedules,
  dictionary,
}: Omit<PayScheduleOverviewProps, BaseComponentKeys>) {
  useI18n('Company.Management.PaySchedule')
  useComponentDictionary(
    'Company.Management.PaySchedule',
    pickNamespaceDictionary(dictionary, 'Company.Management.PaySchedule'),
  )
  useI18n('Company.Management.AutoPilotDialog')
  useComponentDictionary(
    'Company.Management.AutoPilotDialog',
    pickNamespaceDictionary(dictionary, 'Company.Management.AutoPilotDialog'),
  )
  const { onEvent } = useBase()
  const [autoPilotSchedule, setAutoPilotSchedule] = useState<PayScheduleShow>()

  const handleEditAutoPilot = (schedule: PayScheduleShow) => {
    setAutoPilotSchedule(schedule)
    onEvent(componentEvents.PAY_SCHEDULE_AUTO_PILOT_EDIT, { schedule })
  }

  const handleDialogEvent: OnEventType<EventType, unknown> = (type, data) => {
    if (
      type === componentEvents.PAY_SCHEDULE_AUTO_PILOT_ENABLED ||
      type === componentEvents.PAY_SCHEDULE_AUTO_PILOT_DISABLED ||
      type === componentEvents.PAY_SCHEDULE_AUTO_PILOT_DISMISSED
    ) {
      setAutoPilotSchedule(undefined)
    }
    onEvent(type, data)
  }

  return (
    <>
      <PayScheduleOverviewContent
        companyId={companyId}
        onEvent={onEvent}
        onEditAutoPilot={handleEditAutoPilot}
        enableAutoPilot={enableAutoPilot}
        enableMultipleSchedules={enableMultipleSchedules}
      />
      {autoPilotSchedule ? (
        <AutoPilotDialog
          companyId={companyId}
          schedule={autoPilotSchedule}
          onEvent={handleDialogEvent}
        />
      ) : null}
    </>
  )
}
