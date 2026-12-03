import { createMachine } from 'robot3'
import { useState } from 'react'
import { payScheduleManagementStateMachine } from '../payScheduleManagementStateMachine'
import {
  PayScheduleAssignmentTypeSelectContextual,
  type PayScheduleManagementContextInterface,
} from '../PayScheduleManagementComponents'
import { Flow } from '@/components/Flow/Flow'
import type { OnEventType } from '@/components/Base/useBase'
import type { EventType } from '@/shared/constants'

/**
 * Test host that mounts the real flow machine on its assignment steps, skipping the overview.
 *
 * @internal
 */
export function AssignmentWizardHarness({
  companyId,
  onEvent,
}: {
  companyId: string
  onEvent: OnEventType<EventType, unknown>
}) {
  const [machine] = useState(() =>
    createMachine(
      'assignmentType',
      payScheduleManagementStateMachine,
      (context: PayScheduleManagementContextInterface) => ({
        ...context,
        companyId,
        component: PayScheduleAssignmentTypeSelectContextual,
        successAlert: null,
      }),
    ),
  )

  return <Flow machine={machine} onEvent={onEvent} />
}
