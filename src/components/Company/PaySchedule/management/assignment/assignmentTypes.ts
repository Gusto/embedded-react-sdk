import type { PayScheduleAssignmentBodyType } from '@gusto/embedded-api/models/components/payscheduleassignmentbody'
/**
 * The assignment types supported by the management flow.
 *
 * @public
 */
export type PayScheduleAssignmentMode = Extract<
  PayScheduleAssignmentBodyType,
  'single' | 'hourly_salaried' | 'by_department' | 'by_employee'
>

/**
 * Schedule picks for an assignment, used to pre-fill the schedule step.
 *
 * @public
 */
export type PayScheduleAssignmentDefaultValues = {
  /** Schedule per department (`by_department`). */
  departments?: { departmentUuid: string; payScheduleUuid: string }[]
  /** Schedule per employee (`by_employee`). */
  employees?: { employeeUuid: string; payScheduleUuid: string }[]
  /** Schedule for everyone (`single`) or for employees outside every department (`by_department`). */
  defaultPayScheduleUuid?: string
  /** Schedule for hourly employees (`hourly_salaried`). */
  hourlyPayScheduleUuid?: string
  /** Schedule for salaried employees (`hourly_salaried`). */
  salariedPayScheduleUuid?: string
}

/**
 * Picks plus the type they were made under, as carried by the `create` and `back` events.
 *
 * @internal
 */
export type AssignmentDraft = PayScheduleAssignmentDefaultValues & {
  assignmentType?: PayScheduleAssignmentMode
}
