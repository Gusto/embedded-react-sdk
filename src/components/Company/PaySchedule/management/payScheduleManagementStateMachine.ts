import { reduce, state, transition } from 'robot3'
import type { ComponentType } from 'react'
import { PayScheduleAssignmentBodyType } from '@gusto/embedded-api/models/components/payscheduleassignmentbody'
import type { PayScheduleShow } from '@gusto/embedded-api/models/components/payschedulelistitem'
import type { PayScheduleManagementContextInterface } from './PayScheduleManagementComponents'
import {
  PayScheduleOverviewContextual,
  PayScheduleEditFormContextual,
  PayScheduleAssignmentTypeSelectContextual,
  PayScheduleAssignmentFormContextual,
  PayScheduleAssignmentCreateScheduleContextual,
} from './PayScheduleManagementComponents'
import type {
  AssignmentDraft,
  SupportedAssignmentType,
} from './PayScheduleAssignment/usePayScheduleAssignment'
import { componentEvents } from '@/shared/constants'
import type { MachineEventType, MachineTransition } from '@/types/Helpers'

type EventPayloads = {
  [componentEvents.PAY_SCHEDULE_UPDATE]: { uuid: string }
  [componentEvents.PAY_SCHEDULE_CREATED]: { paySchedule: PayScheduleShow }
  [componentEvents.PAY_SCHEDULE_ASSIGNMENT_TYPE_SELECTED]: { type: SupportedAssignmentType }
  [componentEvents.PAY_SCHEDULE_CREATE]: AssignmentDraft | undefined
  [componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK]: AssignmentDraft | undefined
}

const toOverview = reduce(
  (ctx: PayScheduleManagementContextInterface): PayScheduleManagementContextInterface => ({
    ...ctx,
    component: PayScheduleOverviewContextual as ComponentType,
    payScheduleId: undefined,
    successAlert: null,
  }),
)

const toOverviewWithAlert = (alert: PayScheduleManagementContextInterface['successAlert']) =>
  reduce((ctx: PayScheduleManagementContextInterface): PayScheduleManagementContextInterface => ({
    ...ctx,
    component: PayScheduleOverviewContextual as ComponentType,
    payScheduleId: undefined,
    successAlert: alert,
  }))

/** @internal */
export const payScheduleManagementStateMachine = {
  overview: state<MachineTransition>(
    transition(
      componentEvents.PAY_SCHEDULE_UPDATE,
      'editSchedule',
      reduce(
        (
          ctx: PayScheduleManagementContextInterface,
          ev: MachineEventType<EventPayloads, typeof componentEvents.PAY_SCHEDULE_UPDATE>,
        ): PayScheduleManagementContextInterface => ({
          ...ctx,
          component: PayScheduleEditFormContextual as ComponentType,
          payScheduleId: ev.payload.uuid,
        }),
      ),
    ),
    transition(
      componentEvents.PAY_SCHEDULE_MANAGE_ASSIGNMENT,
      'assignmentType',
      reduce(
        (ctx: PayScheduleManagementContextInterface): PayScheduleManagementContextInterface => ({
          ...ctx,
          component: PayScheduleAssignmentTypeSelectContextual as ComponentType,
          assignmentType: undefined,
          assignmentDraft: undefined,
          successAlert: null,
        }),
      ),
    ),
    transition(componentEvents.PAY_SCHEDULE_MANAGEMENT_ALERT_DISMISSED, 'overview', toOverview),
  ),
  editSchedule: state<MachineTransition>(
    transition(componentEvents.PAY_SCHEDULE_UPDATED, 'overview', toOverview),
    transition(componentEvents.CANCEL, 'overview', toOverview),
  ),
  /**
   * Entered directly from PaySchedule.tsx's initial routing when the company has no pay
   * schedules yet — there's no overview to fall back to, so CANCEL isn't handled here, and
   * PayScheduleCreateFormContextual renders the form without a Cancel action.
   */
  createSchedule: state<MachineTransition>(
    transition(componentEvents.PAY_SCHEDULE_CREATED, 'overview', toOverview),
  ),
  assignmentType: state<MachineTransition>(
    transition(componentEvents.PAY_SCHEDULE_ASSIGNMENT_CANCEL, 'overview', toOverview),
    transition(
      componentEvents.PAY_SCHEDULE_ASSIGNMENT_TYPE_SELECTED,
      'assignmentForm',
      reduce(
        (
          ctx: PayScheduleManagementContextInterface,
          ev: MachineEventType<
            EventPayloads,
            typeof componentEvents.PAY_SCHEDULE_ASSIGNMENT_TYPE_SELECTED
          >,
        ): PayScheduleManagementContextInterface => ({
          ...ctx,
          component: PayScheduleAssignmentFormContextual as ComponentType,
          assignmentType: ev.payload.type,
          // Switching type invalidates every schedule already picked under the old one, so a
          // Single → HourlySalaried → Back → Single round trip can't resurrect a stale uuid.
          assignmentDraft: ctx.assignmentType === ev.payload.type ? ctx.assignmentDraft : undefined,
        }),
      ),
    ),
  ),
  assignmentForm: state<MachineTransition>(
    transition(
      componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK,
      'assignmentType',
      reduce(
        (
          ctx: PayScheduleManagementContextInterface,
          ev: MachineEventType<EventPayloads, typeof componentEvents.PAY_SCHEDULE_ASSIGNMENT_BACK>,
        ): PayScheduleManagementContextInterface => ({
          ...ctx,
          component: PayScheduleAssignmentTypeSelectContextual as ComponentType,
          assignmentDraft: { ...ctx.assignmentDraft, ...ev.payload },
        }),
      ),
    ),
    transition(
      componentEvents.PAY_SCHEDULE_CREATE,
      'assignmentCreateSchedule',
      reduce(
        (
          ctx: PayScheduleManagementContextInterface,
          ev: MachineEventType<EventPayloads, typeof componentEvents.PAY_SCHEDULE_CREATE>,
        ): PayScheduleManagementContextInterface => {
          const { assignmentType, ...picks } = ev.payload ?? {}

          return {
            ...ctx,
            component: PayScheduleAssignmentCreateScheduleContextual as ComponentType,
            assignmentType: assignmentType ?? ctx.assignmentType,
            assignmentDraft: { ...ctx.assignmentDraft, ...picks },
          }
        },
      ),
    ),
    transition(
      componentEvents.PAY_SCHEDULE_ASSIGNED,
      'overview',
      toOverviewWithAlert('assignmentUpdated'),
    ),
  ),
  assignmentCreateSchedule: state<MachineTransition>(
    transition(
      componentEvents.PAY_SCHEDULE_CREATED,
      'assignmentForm',
      reduce(
        (
          ctx: PayScheduleManagementContextInterface,
          ev: MachineEventType<EventPayloads, typeof componentEvents.PAY_SCHEDULE_CREATED>,
        ): PayScheduleManagementContextInterface => ({
          ...ctx,
          component: PayScheduleAssignmentFormContextual as ComponentType,
          assignmentDraft: {
            ...ctx.assignmentDraft,
            defaultPayScheduleUuid:
              ctx.assignmentType === PayScheduleAssignmentBodyType.ByDepartment ||
              ctx.assignmentType === PayScheduleAssignmentBodyType.ByEmployee
                ? ctx.assignmentDraft?.defaultPayScheduleUuid
                : ev.payload.paySchedule.uuid,
          },
        }),
      ),
    ),
    transition(
      componentEvents.CANCEL,
      'assignmentForm',
      reduce(
        (ctx: PayScheduleManagementContextInterface): PayScheduleManagementContextInterface => ({
          ...ctx,
          component: PayScheduleAssignmentFormContextual as ComponentType,
        }),
      ),
    ),
  ),
}
