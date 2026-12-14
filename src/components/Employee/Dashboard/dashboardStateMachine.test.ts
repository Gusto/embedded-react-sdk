import { describe, expect, it } from 'vitest'
import { createMachine, interpret, type SendFunction } from 'robot3'
import { dashboardStateMachine } from './dashboardStateMachine'
import { DashboardViewContextual, type DashboardContextInterface } from './DashboardComponents'
import { componentEvents } from '@/shared/constants'

type DashboardState = keyof typeof dashboardStateMachine

function createService(initialState: DashboardState = 'index') {
  const machine = createMachine(
    initialState,
    dashboardStateMachine,
    (initialContext: DashboardContextInterface): DashboardContextInterface => ({
      ...initialContext,
      component: DashboardViewContextual,
      employeeId: 'employee-123',
    }),
  )
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return interpret(machine, () => {}, {} as any)
}

function send(service: ReturnType<typeof createService>, type: string, payload?: unknown) {
  ;(service.send as SendFunction<string>)({ type, payload })
}

describe('dashboardStateMachine — documentManager', () => {
  it('enters documentManager from index on EMPLOYEE_MANAGEMENT_DOCUMENTS_CARD_VIEW_REQUESTED', () => {
    const service = createService('index')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_DOCUMENTS_CARD_VIEW_REQUESTED, {
      employeeId: 'employee-123',
      formId: 'form-1',
    })
    expect(service.machine.current).toBe('documentManager')
    expect(service.context.formId).toBe('form-1')
  })

  it('returns to index without an alert on CANCEL', () => {
    const service = createService('documentManager')
    send(service, componentEvents.CANCEL)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })
})

describe('dashboardStateMachine — success alerts', () => {
  it('returns to index with the federalTaxesUpdated alert after the federal taxes form submits', () => {
    const service = createService('federalTaxes')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_FEDERAL_TAXES_EDIT_FORM_SUBMITTED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('federalTaxesUpdated')
  })

  it('returns to index without an alert when the federal taxes form is cancelled', () => {
    const service = createService('federalTaxes')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_FEDERAL_TAXES_EDIT_FORM_CANCELLED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('returns to index with the stateTaxesUpdated alert after the state taxes form saves', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_STATE_TAXES_UPDATED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('stateTaxesUpdated')
  })

  it('returns to index without an alert when the state taxes form is cancelled', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_STATE_TAXES_EDIT_CANCELLED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('returns to index with the deductionAdded alert after a deduction is created', () => {
    const service = createService('editDeduction')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_DEDUCTIONS_EDIT_FORM_CREATED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('deductionAdded')
  })

  it('returns to index with the deductionUpdated alert after a deduction is updated', () => {
    const service = createService('editDeduction')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_DEDUCTIONS_EDIT_FORM_UPDATED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('deductionUpdated')
  })

  it('returns to index without an alert when the deduction form is cancelled', () => {
    const service = createService('editDeduction')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_DEDUCTIONS_EDIT_FORM_CANCELLED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('stays on index with the deductionDeleted alert after a deduction is deleted from the card', () => {
    const service = createService('index')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_DEDUCTIONS_CARD_DELETED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('deductionDeleted')
  })

  it('returns to index with the bankAccountAdded alert after the bank form submits', () => {
    const service = createService('paymentBankForm')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_BANK_FORM_SUBMITTED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('bankAccountAdded')
  })

  it('returns to index without an alert when the bank form is cancelled', () => {
    const service = createService('paymentBankForm')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_BANK_FORM_CANCELLED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('returns to index with the splitUpdated alert after the split form submits', () => {
    const service = createService('paymentSplitView')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_SPLIT_FORM_SUBMITTED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('splitUpdated')
  })

  it('returns to index without an alert when the split form is cancelled', () => {
    const service = createService('paymentSplitView')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_SPLIT_FORM_CANCELLED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('stays on index with the bankAccountDeleted alert after a bank account is deleted from the card', () => {
    const service = createService('index')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_CARD_BANK_ACCOUNT_DELETED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('bankAccountDeleted')
  })

  it('returns to index with the jobAdded alert after the add job form submits', () => {
    const service = createService('addJob')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_COMPENSATION_ADD_JOB_FORM_SUBMITTED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('jobAdded')
  })

  it('returns to index with the jobAdded alert after the add another job form submits', () => {
    const service = createService('addAnotherJob')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_COMPENSATION_ADD_ANOTHER_JOB_FORM_SUBMITTED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('jobAdded')
  })

  it('returns to index without an alert after the edit compensation form submits', () => {
    const service = createService('editCompensation')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_COMPENSATION_EDIT_FORM_SUBMITTED)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('opens the edit compensation form for the requested job', () => {
    const service = createService('index')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_COMPENSATION_CARD_EDIT_REQUESTED, {
      employeeId: 'employee-123',
      jobId: 'job-1',
    })
    expect(service.machine.current).toBe('editCompensation')
    expect(service.context.currentJobId).toBe('job-1')
  })

  it('clears the alert when it is dismissed', () => {
    const service = createService('federalTaxes')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_FEDERAL_TAXES_EDIT_FORM_SUBMITTED)
    send(service, componentEvents.EMPLOYEE_DISMISS)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('clears the alert when an edit screen is opened again', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_STATE_TAXES_UPDATED)
    send(service, componentEvents.EMPLOYEE_MANAGEMENT_STATE_TAXES_EDIT_REQUESTED)
    expect(service.machine.current).toBe('stateTaxes')
    expect(service.context.successAlert).toBeNull()
  })
})
