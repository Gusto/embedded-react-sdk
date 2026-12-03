import { PayScheduleAssignmentType } from '@gusto/embedded-api/models/components/payscheduleassignment'
import type { PayScheduleAssignment } from '@gusto/embedded-api/models/components/payscheduleassignment'
import type {
  PayScheduleAssignmentDefaultValues,
  SupportedAssignmentType,
} from './usePayScheduleAssignment'

/**
 * Narrows the API's assignment type to one the management flow can edit.
 *
 * @internal
 */
export function toSupportedType(
  type: PayScheduleAssignmentType | null | undefined,
): SupportedAssignmentType | undefined {
  switch (type) {
    case PayScheduleAssignmentType.Single:
    case PayScheduleAssignmentType.HourlySalaried:
    case PayScheduleAssignmentType.ByDepartment:
    case PayScheduleAssignmentType.ByEmployee:
      return type
    default:
      return undefined
  }
}

/**
 * The company's current picks, so the schedule step opens on what's already configured
 * instead of proposing a change the user didn't ask for. Picks only carry over when the type
 * being edited is the type already in effect.
 *
 * @internal
 */
export function toDefaultValues(
  assignment: PayScheduleAssignment | undefined,
  assignmentType: SupportedAssignmentType,
): PayScheduleAssignmentDefaultValues {
  if (toSupportedType(assignment?.type) !== assignmentType) {
    return {}
  }

  return {
    defaultPayScheduleUuid: assignment?.defaultPayScheduleUuid ?? undefined,
    hourlyPayScheduleUuid: assignment?.hourlyPayScheduleUuid ?? undefined,
    salariedPayScheduleUuid: assignment?.salariedPayScheduleUuid ?? undefined,
    employees: assignment?.employees?.flatMap(({ employeeUuid, payScheduleUuid }) =>
      employeeUuid && payScheduleUuid ? [{ employeeUuid, payScheduleUuid }] : [],
    ),
    departments: assignment?.departments?.flatMap(({ departmentUuid, payScheduleUuid }) =>
      departmentUuid && payScheduleUuid ? [{ departmentUuid, payScheduleUuid }] : [],
    ),
  }
}
