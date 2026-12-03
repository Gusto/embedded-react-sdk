import { PayScheduleAssignmentBodyType } from '@gusto/embedded-api/models/components/payscheduleassignmentbody'
import type { EmployeeSelection } from './AssignmentEmployeeStepPresentation'
import type { DepartmentSelection } from './AssignmentDepartmentStepPresentation'
import type {
  PayScheduleAssignmentDefaultValues,
  SupportedAssignmentType,
} from './usePayScheduleAssignment'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * The assignment the user built, already collapsed to the type that actually gets submitted.
 * Doubles as the request body and as the `assigned` event payload.
 *
 * @internal
 */
export type AssignmentSelection =
  | {
      type: typeof PayScheduleAssignmentBodyType.Single
      defaultPayScheduleUuid: string
    }
  | {
      type: typeof PayScheduleAssignmentBodyType.HourlySalaried
      hourlyPayScheduleUuid: string
      salariedPayScheduleUuid: string
    }
  | ({ type: typeof PayScheduleAssignmentBodyType.ByDepartment } & DepartmentSelection)
  | ({ type: typeof PayScheduleAssignmentBodyType.ByEmployee } & EmployeeSelection)

/**
 * Collapses the picks for a type into the selection that gets submitted: a selection where
 * every group got the same schedule is a `single` assignment. Collapsing here rather than at
 * submit keeps the previewed changes identical to what gets sent.
 *
 * @internal
 */
export function toAssignmentSelection(
  assignmentType: SupportedAssignmentType,
  {
    defaultPayScheduleUuid,
    hourlyPayScheduleUuid,
    salariedPayScheduleUuid,
    departments,
    employees,
  }: PayScheduleAssignmentDefaultValues,
): AssignmentSelection {
  if (assignmentType === PayScheduleAssignmentBodyType.ByEmployee) {
    const selections = ensureRequired(employees)
    const firstSchedule = selections[0]?.payScheduleUuid
    if (
      firstSchedule &&
      selections.every(selection => selection.payScheduleUuid === firstSchedule)
    ) {
      return { type: PayScheduleAssignmentBodyType.Single, defaultPayScheduleUuid: firstSchedule }
    }
    return { type: PayScheduleAssignmentBodyType.ByEmployee, employees: selections }
  }
  if (assignmentType === PayScheduleAssignmentBodyType.ByDepartment) {
    const defaultUuid = ensureRequired(defaultPayScheduleUuid)
    const selections = ensureRequired(departments)
    if (
      selections.length === 0 ||
      selections.every(selection => selection.payScheduleUuid === defaultUuid)
    ) {
      return { type: PayScheduleAssignmentBodyType.Single, defaultPayScheduleUuid: defaultUuid }
    }
    return {
      type: PayScheduleAssignmentBodyType.ByDepartment,
      defaultPayScheduleUuid: defaultUuid,
      departments: selections,
    }
  }
  if (assignmentType === PayScheduleAssignmentBodyType.HourlySalaried) {
    const hourly = ensureRequired(hourlyPayScheduleUuid)
    const salaried = ensureRequired(salariedPayScheduleUuid)
    if (hourly === salaried) {
      return { type: PayScheduleAssignmentBodyType.Single, defaultPayScheduleUuid: hourly }
    }
    return {
      type: PayScheduleAssignmentBodyType.HourlySalaried,
      hourlyPayScheduleUuid: hourly,
      salariedPayScheduleUuid: salaried,
    }
  }
  return {
    type: PayScheduleAssignmentBodyType.Single,
    defaultPayScheduleUuid: ensureRequired(defaultPayScheduleUuid),
  }
}
