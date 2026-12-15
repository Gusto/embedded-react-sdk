import { describe, expect, it } from 'vitest'
import { createMachine, interpret, type SendFunction } from 'robot3'
import { confirmWireDetailsMachine } from './confirmWireDetailsStateMachine'
import {
  WireInstructionsContextual,
  ConfirmWireDetailsFormContextual,
  type ConfirmWireDetailsContextInterface,
} from './ConfirmWireDetailsComponents'
import { payrollWireEvents } from '@/shared/constants'

function createService() {
  const machine = createMachine(
    'wireInstructions',
    confirmWireDetailsMachine,
    (initialContext: ConfirmWireDetailsContextInterface): ConfirmWireDetailsContextInterface => ({
      ...initialContext,
      component: WireInstructionsContextual,
      companyId: 'test-company',
      selectedWireInId: 'wire-newer',
    }),
  )
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return interpret(machine, () => {}, {} as any)
}

function send(service: ReturnType<typeof createService>, type: string, payload?: unknown) {
  ;(service.send as SendFunction<string>)({ type, payload })
}

describe('confirmWireDetailsMachine', () => {
  it('stays on the instructions step and tracks the request picked in the dropdown', () => {
    const service = createService()

    send(service, payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_SELECT, {
      selectedWireInId: 'wire-older',
    })

    expect(service.machine.current).toBe('wireInstructions')
    expect(service.context).toMatchObject({
      component: WireInstructionsContextual,
      selectedWireInId: 'wire-older',
    })
  })

  it('moves to the confirmation form for the request chosen on the instructions step', () => {
    const service = createService()

    send(service, payrollWireEvents.PAYROLL_WIRE_INSTRUCTIONS_DONE, {
      selectedWireInId: 'wire-older',
    })

    expect(service.machine.current).toBe('confirmForm')
    expect(service.context).toMatchObject({
      component: ConfirmWireDetailsFormContextual,
      selectedWireInId: 'wire-older',
    })
  })
})
