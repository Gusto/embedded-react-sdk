import { state, transition, reduce } from 'robot3'
import type { ConfirmWireDetailsContextInterface } from './ConfirmWireDetailsComponents'
import { ConfirmWireDetailsFormContextual } from './ConfirmWireDetailsComponents'
import { payrollWireEvents } from '@/shared/constants'
import type { MachineEventType, MachineTransition } from '@/types/Helpers'

/**
 * Payload shapes for the events the wire-confirmation machine reacts to.
 *
 * @internal
 */
export type EventPayloads = {
  /** Wire-in request selected within the instructions screen. */
  [payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_SELECT]: {
    selectedWireInId: string
  }
  /** Instructions screen completed; advances to the confirmation form. */
  [payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_DONE]: {
    selectedWireInId: string
  }
}

/**
 * Steps of one open wire-confirmation modal session. A session starts in `wireInstructions` and
 * is unmounted by its parent on close, cancel, or submit, so `confirmForm` needs no exit
 * transition.
 *
 * @internal
 */
export const confirmWireDetailsMachine = {
  wireInstructions: state<MachineTransition>(
    transition(
      payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_SELECT,
      'wireInstructions',
      reduce(
        (
          ctx: ConfirmWireDetailsContextInterface,
          ev: MachineEventType<
            EventPayloads,
            typeof payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_SELECT
          >,
        ): ConfirmWireDetailsContextInterface => ({
          ...ctx,
          selectedWireInId: ev.payload.selectedWireInId,
        }),
      ),
    ),
    transition(
      payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_DONE,
      'confirmForm',
      reduce(
        (
          ctx: ConfirmWireDetailsContextInterface,
          ev: MachineEventType<
            EventPayloads,
            typeof payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_DONE
          >,
        ): ConfirmWireDetailsContextInterface => ({
          ...ctx,
          component: ConfirmWireDetailsFormContextual,
          selectedWireInId: ev.payload.selectedWireInId,
        }),
      ),
    ),
  ),
  confirmForm: state<MachineTransition>(),
}
