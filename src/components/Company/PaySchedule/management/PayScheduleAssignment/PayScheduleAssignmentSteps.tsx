import { usePaySchedulesGetAssignmentsSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAssignments'
import {
  useDepartmentsGetAll,
  useDepartmentsGetAllSuspense,
} from '@gusto/embedded-api/react-query/departmentsGetAll'
import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { usePaySchedulesGetAllSuspense } from '@gusto/embedded-api/react-query/paySchedulesGetAll'
import { usePaySchedulesPreviewAssignmentMutation } from '@gusto/embedded-api/react-query/paySchedulesPreviewAssignment'
import { usePaySchedulesAssignMutation } from '@gusto/embedded-api/react-query/paySchedulesAssign'
import { PayScheduleAssignmentBodyType } from '@gusto/embedded-api/models/components/payscheduleassignmentbody'
import type { PayScheduleAssignmentEmployeeChange } from '@gusto/embedded-api/models/components/payscheduleassignmentemployeechange'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import {
  AssignmentEmployeeStepPresentation,
  type EmployeeSelection,
} from './AssignmentEmployeeStepPresentation'
import { useAssignableEmployees, useAssignableEmployeesSuspense } from './useAssignableEmployees'
import {
  AssignmentDepartmentStepPresentation,
  type DepartmentSelection,
} from './AssignmentDepartmentStepPresentation'
import { AssignmentTypeStepPresentation } from './AssignmentTypeStepPresentation'
import { AssignmentScheduleStepPresentation } from './AssignmentScheduleStepPresentation'
import { AssignmentCompensationStepPresentation } from './AssignmentCompensationStepPresentation'
import { AssignmentReviewStepPresentation } from './AssignmentReviewStepPresentation'
import { getCompanyDepartments, isAssignmentAccessDenied } from './departmentAccess'
import type { AssignmentSelection } from './assignmentSelection'
import type {
  PayScheduleAssignmentDefaultValues,
  SupportedAssignmentType,
} from './usePayScheduleAssignment'
import { getPrimaryCompensation } from './employeeJob'
import type { OnEventType } from '@/components/Base/useBase'
import { useBase, BaseLayout } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import { componentEvents, FlsaStatus, type EventType } from '@/shared/constants'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'

/** @internal */
export function AssignmentTypeStep({
  companyId,
  defaultType,
  onEvent,
}: {
  companyId: string
  defaultType: SupportedAssignmentType
  onEvent: OnEventType<EventType, unknown>
}) {
  const { data, error, isPending } = useDepartmentsGetAll(
    { companyUuid: companyId },
    {
      throwOnError: error => !isAssignmentAccessDenied(error),
    },
  )
  const employees = useAssignableEmployees(companyId)
  if (isPending || employees.status === 'loading') return <BaseLayout isLoading />

  return (
    <AssignmentTypeStepPresentation
      hasEmployees={employees.employees.length > 0}
      employeeAccessDenied={employees.accessDenied}
      hasDepartments={getCompanyDepartments(data?.departmentList).length > 0}
      departmentAccessDenied={isAssignmentAccessDenied(error)}
      defaultType={defaultType}
      onBack={() => {
        onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_CANCEL)
      }}
      onContinue={type => {
        onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_TYPE_SELECTED, { type })
      }}
    />
  )
}

interface AssignmentScheduleStepProps {
  companyId: string
  assignmentType: SupportedAssignmentType
  defaultValues: PayScheduleAssignmentDefaultValues
  onEvent: OnEventType<EventType, unknown>
  onContinue: (picks: PayScheduleAssignmentDefaultValues) => void
}

/** @internal */
export function AssignmentScheduleStep({
  companyId,
  assignmentType,
  defaultValues,
  onEvent,
  onContinue,
}: AssignmentScheduleStepProps) {
  const { defaultPayScheduleUuid, hourlyPayScheduleUuid, salariedPayScheduleUuid } = defaultValues
  const { data: paySchedules } = usePaySchedulesGetAllSuspense({
    companyId,
  })
  const schedules = paySchedules.payScheduleShowResponse ?? []
  const activeSchedule = schedules.find(s => s.active)
  /**
   * A uuid carried in from the company's existing assignment has no option to select if the
   * schedule is no longer in the company's list, which would leave the dropdown blank.
   */
  const preselect = (uuid: string | undefined) =>
    schedules.some(s => s.uuid === uuid) ? uuid : activeSchedule?.uuid

  if (assignmentType === PayScheduleAssignmentBodyType.ByEmployee) {
    return (
      <AssignmentEmployeeStep
        companyId={companyId}
        schedules={schedules}
        selectedEmployees={defaultValues.employees}
        onEvent={onEvent}
        onContinue={onContinue}
      />
    )
  }

  if (assignmentType === PayScheduleAssignmentBodyType.ByDepartment) {
    return (
      <AssignmentDepartmentStep
        companyId={companyId}
        schedules={schedules}
        selectedDepartments={defaultValues.departments}
        defaultPayScheduleUuid={defaultPayScheduleUuid}
        onEvent={onEvent}
        onContinue={onContinue}
      />
    )
  }

  if (assignmentType === PayScheduleAssignmentBodyType.HourlySalaried) {
    return (
      <AssignmentCompensationStepPresentation
        schedules={schedules}
        hourlyPayScheduleUuid={preselect(hourlyPayScheduleUuid)}
        salariedPayScheduleUuid={preselect(salariedPayScheduleUuid)}
        onBack={selection => {
          onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK, selection)
        }}
        onAddPaySchedule={selection => {
          onEvent(componentEvents.PAY_SCHEDULE_CREATE, selection)
        }}
        onContinue={selection => {
          onContinue(selection)
        }}
      />
    )
  }

  return (
    <AssignmentScheduleStepPresentation
      schedules={schedules}
      defaultPayScheduleUuid={preselect(defaultPayScheduleUuid)}
      onBack={selection => {
        onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK, selection)
      }}
      onAddPaySchedule={selection => {
        onEvent(componentEvents.PAY_SCHEDULE_CREATE, selection)
      }}
      onContinue={uuid => {
        onContinue({ defaultPayScheduleUuid: uuid })
      }}
    />
  )
}

function AssignmentEmployeeStep({
  companyId,
  schedules,
  selectedEmployees,
  onEvent,
  onContinue,
}: {
  companyId: string
  schedules: PayScheduleShow[]
  selectedEmployees: EmployeeSelection['employees'] | undefined
  onEvent: OnEventType<EventType, unknown>
  onContinue: (picks: PayScheduleAssignmentDefaultValues) => void
}) {
  const roster = useAssignableEmployeesSuspense(companyId)
  const { data } = usePaySchedulesGetAssignmentsSuspense({ companyId })
  const assignment = data.payScheduleAssignment
  const isEmpty = !roster.accessDenied && roster.employees.length === 0
  const { t } = useTranslation('Company.Management.PayScheduleAssignment')
  useEffect(() => {
    if (isEmpty) {
      onEvent(componentEvents.PAY_SCHEDULE_CREATE, {
        assignmentType: PayScheduleAssignmentBodyType.Single,
        employees: undefined,
        defaultPayScheduleUuid: undefined,
      })
    }
  }, [isEmpty, onEvent])
  if (roster.accessDenied)
    return (
      <BaseLayout>
        <EmployeeAccessWarning
          onBack={() => {
            onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK)
          }}
          label={t('employeeAccessDenied')}
          backLabel={t('backCta')}
        />
      </BaseLayout>
    )
  if (isEmpty) return null
  const fallback = schedules.find(schedule => schedule.active)?.uuid ?? schedules[0]?.uuid ?? ''
  const validSchedule = (uuid: string | null | undefined) =>
    schedules.find(schedule => schedule.uuid === uuid)?.uuid ?? fallback
  const selection: EmployeeSelection = {
    employees: roster.employees.map(employee => {
      const selected = selectedEmployees?.find(
        entry => entry.employeeUuid === employee.uuid,
      )?.payScheduleUuid
      let stored = assignment?.defaultPayScheduleUuid
      if (assignment?.type === PayScheduleAssignmentBodyType.ByEmployee) {
        stored =
          assignment.employees?.find(entry => entry.employeeUuid === employee.uuid)
            ?.payScheduleUuid ?? stored
      } else if (assignment?.type === PayScheduleAssignmentBodyType.ByDepartment) {
        stored =
          assignment.departments?.find(entry => entry.departmentUuid === employee.departmentUuid)
            ?.payScheduleUuid ?? stored
      } else if (assignment?.type === PayScheduleAssignmentBodyType.HourlySalaried) {
        const status = employee.flsaStatus ?? getPrimaryCompensation(employee)?.flsaStatus
        stored =
          status === FlsaStatus.NONEXEMPT ||
          status === FlsaStatus.SALARIED_NONEXEMPT ||
          status === FlsaStatus.COMMISSION_ONLY_NONEXEMPT
            ? assignment.hourlyPayScheduleUuid
            : assignment.salariedPayScheduleUuid
      }
      return { employeeUuid: employee.uuid, payScheduleUuid: validSchedule(selected ?? stored) }
    }),
  }
  return (
    <AssignmentEmployeeStepPresentation
      employees={roster.employees}
      schedules={schedules}
      selection={selection}
      onBack={draft => {
        onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK, draft)
      }}
      onAddPaySchedule={draft => {
        onEvent(componentEvents.PAY_SCHEDULE_CREATE, draft)
      }}
      onContinue={draft => {
        onContinue(draft)
      }}
    />
  )
}

function EmployeeAccessWarning({
  onBack,
  label,
  backLabel,
}: {
  onBack: () => void
  label: string
  backLabel: string
}) {
  const Components = useComponentContext()
  return (
    <>
      <Components.Alert status="warning" label={label} />
      <Components.Button variant="secondary" onClick={onBack}>
        {backLabel}
      </Components.Button>
    </>
  )
}

function AssignmentDepartmentStep({
  companyId,
  schedules,
  selectedDepartments,
  defaultPayScheduleUuid,
  onEvent,
  onContinue,
}: {
  companyId: string
  schedules: PayScheduleShow[]
  selectedDepartments: DepartmentSelection['departments'] | undefined
  defaultPayScheduleUuid: string | undefined
  onEvent: OnEventType<EventType, unknown>
  onContinue: (picks: PayScheduleAssignmentDefaultValues) => void
}) {
  const { data } = useDepartmentsGetAllSuspense({ companyUuid: companyId })
  const departments = getCompanyDepartments(data.departmentList)
  const hasDepartments = departments.length > 0

  useEffect(() => {
    if (!hasDepartments) {
      onEvent(componentEvents.PAY_SCHEDULE_CREATE, {
        assignmentType: PayScheduleAssignmentBodyType.Single,
        departments: undefined,
        defaultPayScheduleUuid: undefined,
      })
    }
  }, [hasDepartments, onEvent])

  if (!hasDepartments) return null

  const fallbackUuid = schedules.find(schedule => schedule.active)?.uuid ?? schedules[0]?.uuid ?? ''
  const preselect = (uuid: string | undefined) =>
    schedules.find(schedule => schedule.uuid === uuid)?.uuid ?? fallbackUuid

  return (
    <AssignmentDepartmentStepPresentation
      departments={departments}
      schedules={schedules}
      selection={{
        defaultPayScheduleUuid: preselect(defaultPayScheduleUuid),
        departments: departments.map(department => ({
          departmentUuid: ensureRequired(department.uuid),
          payScheduleUuid: preselect(
            selectedDepartments?.find(selection => selection.departmentUuid === department.uuid)
              ?.payScheduleUuid,
          ),
        })),
      }}
      onBack={selection => {
        onEvent(componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK, selection)
      }}
      onAddPaySchedule={selection => {
        onEvent(componentEvents.PAY_SCHEDULE_CREATE, selection)
      }}
      onContinue={selection => {
        onContinue(selection)
      }}
    />
  )
}

/** @internal */
export function AssignmentReviewStep({
  companyId,
  assignment,
  onBack,
}: {
  companyId: string
  assignment: AssignmentSelection
  onBack: () => void
}) {
  const { onEvent, baseSubmitHandler, error } = useBase()
  const [employeeChanges, setEmployeeChanges] = useState<
    PayScheduleAssignmentEmployeeChange[] | null
  >(null)
  const { mutateAsync: previewAssignment, isPending: isPreviewLoading } =
    usePaySchedulesPreviewAssignmentMutation()
  const { mutateAsync: assignSchedules, isPending: isAssigning } = usePaySchedulesAssignMutation()

  useEffect(() => {
    void baseSubmitHandler(undefined, async () => {
      const response = await previewAssignment({
        request: { companyId, payScheduleAssignmentBody: assignment },
      })
      setEmployeeChanges(response.payScheduleAssignmentPreview?.employeeChanges ?? [])
    })
  }, [companyId, assignment, previewAssignment, baseSubmitHandler])

  // The enclosing BaseComponent's own BaseLayout already renders `error` for this whole
  // component tree, so surface only the loading state here to avoid rendering it twice.
  if (error) {
    return null
  }
  if (isPreviewLoading || !employeeChanges) {
    return <BaseLayout isLoading />
  }

  return (
    <AssignmentReviewStepPresentation
      employeeChanges={employeeChanges}
      isSubmitting={isAssigning}
      onBack={onBack}
      onSubmit={() => {
        void baseSubmitHandler(undefined, async () => {
          await assignSchedules({
            request: {
              companyId,
              payScheduleAssignmentBody: assignment,
            },
          })
          onEvent(componentEvents.PAY_SCHEDULE_ASSIGNED, { ...assignment, employeeChanges })
        })
      }}
    />
  )
}
