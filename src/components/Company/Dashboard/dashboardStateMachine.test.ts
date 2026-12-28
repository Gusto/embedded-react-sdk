import { describe, expect, it } from 'vitest'
import { createMachine, interpret, type SendFunction } from 'robot3'
import { dashboardStateMachine } from './dashboardStateMachine'
import { DashboardViewContextual, type DashboardContextInterface } from './DashboardComponents'
import { componentEvents } from '@/shared/constants'

function createService(initialState: keyof typeof dashboardStateMachine = 'companyForms') {
  const machine = createMachine(
    initialState,
    dashboardStateMachine,
    (initialContext: DashboardContextInterface): DashboardContextInterface => ({
      ...initialContext,
      component: DashboardViewContextual,
      companyId: 'company-123',
      successAlert: null,
      pendingAlert: null,
    }),
  )
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return interpret(machine, () => {}, {} as any)
}

function send(service: ReturnType<typeof createService>, type: string) {
  ;(service.send as SendFunction<string>)({ type })
}

function sendWithPayload(
  service: ReturnType<typeof createService>,
  type: string,
  payload: Record<string, unknown>,
) {
  ;(service.send as SendFunction<string>)({ type, payload })
}

describe('dashboardStateMachine — industry', () => {
  it('opens the industry spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_INDUSTRY_EDIT_REQUESTED)

    expect(service.machine.current).toBe('industry')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('returns to the cards with an alert on the management event', () => {
    const service = createService('industry')
    send(service, componentEvents.COMPANY_MANAGEMENT_INDUSTRY_UPDATED)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('industryUpdated')
    expect(service.context.header).toBeNull()
  })

  it('returns without an alert on the back header', () => {
    const service = createService('industry')
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('ignores a generic CANCEL and the onboarding save event, which IndustryEditForm translates', () => {
    // Flow re-emits every event raised inside the spoke to this machine. A CANCEL transition
    // here would fire for a cancel on a screen inside the spoke and eject the user from it.
    const service = createService('industry')
    send(service, componentEvents.CANCEL)
    send(service, componentEvents.COMPANY_INDUSTRY_SELECTED)

    expect(service.machine.current).toBe('industry')
  })
})

describe('dashboardStateMachine — locations', () => {
  it('opens the locations spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_LOCATIONS_EDIT_REQUESTED)

    expect(service.machine.current).toBe('locations')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('stays on the locations spoke as addresses are saved, recording the alert rather than showing it', () => {
    const service = createService('locations')
    send(service, componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED)

    expect(service.machine.current).toBe('locations')
    expect(service.context.pendingAlert).toBe('locationsUpdated')
    expect(service.context.successAlert).toBeNull()
  })

  it('surfaces "Locations updated" on leaving after an address was saved', () => {
    const service = createService('locations')
    send(service, componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED)
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('locationsUpdated')
    expect(service.context.pendingAlert).toBeNull()
  })

  it('returns without an alert when nothing was saved during the visit', () => {
    const service = createService('locations')
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('ignores a generic CANCEL and the onboarding save events, which LocationsFlow translates', () => {
    // The flow's own machine transitions on a bare CANCEL to return an address form to the
    // list, and Flow re-emits that upward. A CANCEL transition here would close the whole spoke
    // whenever a user cancelled a single address form.
    const service = createService('locations')
    send(service, componentEvents.CANCEL)
    send(service, componentEvents.COMPANY_LOCATION_CREATED)
    send(service, componentEvents.COMPANY_LOCATION_UPDATED)
    send(service, componentEvents.COMPANY_LOCATION_DONE)

    expect(service.machine.current).toBe('locations')
    expect(service.context.pendingAlert).toBeNull()

    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    // Nothing was recorded, so leaving must not claim a change.
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })
})

describe('dashboardStateMachine — locationAdd', () => {
  it('opens the add address spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_LOCATIONS_ADD_REQUESTED)

    expect(service.machine.current).toBe('locationAdd')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('returns to the cards with "Locations updated" once the address is saved', () => {
    const service = createService('locationAdd')
    send(service, componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('locationsUpdated')
    expect(service.context.header).toBeNull()
  })

  it('returns without an alert on the back header', () => {
    const service = createService('locationAdd')
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('stays put on a generic CANCEL and the onboarding create event, which LocationAddForm translates', () => {
    const service = createService('locationAdd')
    send(service, componentEvents.CANCEL)
    send(service, componentEvents.COMPANY_LOCATION_CREATED)

    expect(service.machine.current).toBe('locationAdd')
  })
})

describe('dashboardStateMachine — bankAccount', () => {
  it('opens the bank account spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_EDIT_REQUESTED)

    expect(service.machine.current).toBe('bankAccount')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('stays on the bank account spoke across add and verify, recording the alert rather than showing it', () => {
    // Adding an account and verifying its micro-deposits are separate steps of one visit, so
    // returning to the cards on the first would strand the user before the second.
    const service = createService('bankAccount')
    send(service, componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED)

    expect(service.machine.current).toBe('bankAccount')
    expect(service.context.pendingAlert).toBe('bankAccountUpdated')
    expect(service.context.successAlert).toBeNull()
  })

  it('surfaces "Bank account updated" on leaving after a change', () => {
    const service = createService('bankAccount')
    send(service, componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED)
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('bankAccountUpdated')
    expect(service.context.pendingAlert).toBeNull()
  })

  it('ignores a generic CANCEL and the onboarding events, which BankAccountFlow translates', () => {
    // The flow's own machine transitions on a bare CANCEL to return the verification form to
    // the account details, and Flow re-emits that upward. A CANCEL transition here would close
    // the whole spoke whenever a user backed out of verification.
    const service = createService('bankAccount')
    send(service, componentEvents.CANCEL)
    send(service, componentEvents.COMPANY_BANK_ACCOUNT_CREATED)
    send(service, componentEvents.COMPANY_BANK_ACCOUNT_VERIFIED)
    send(service, componentEvents.COMPANY_BANK_ACCOUNT_CANCEL)
    send(service, componentEvents.COMPANY_BANK_ACCOUNT_DONE)

    expect(service.machine.current).toBe('bankAccount')
    expect(service.context.pendingAlert).toBeNull()

    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    // Nothing was recorded, so leaving must not claim a change.
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })
})

describe('dashboardStateMachine — federalTaxes', () => {
  it('opens the federal taxes spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_FEDERAL_TAXES_EDIT_REQUESTED)

    expect(service.machine.current).toBe('federalTaxes')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('returns to the cards with an alert on the management event', () => {
    const service = createService('federalTaxes')
    send(service, componentEvents.COMPANY_MANAGEMENT_FEDERAL_TAXES_UPDATED)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('federalTaxesUpdated')
    expect(service.context.header).toBeNull()
  })

  it('ignores both onboarding save events, which FederalTaxesEditForm translates', () => {
    // Both fire on one save. Declaring either here as well would transition twice.
    const service = createService('federalTaxes')
    send(service, componentEvents.COMPANY_FEDERAL_TAXES_UPDATED)
    send(service, componentEvents.COMPANY_FEDERAL_TAXES_DONE)
    send(service, componentEvents.CANCEL)

    expect(service.machine.current).toBe('federalTaxes')
  })
})

describe('dashboardStateMachine — companyForms', () => {
  it('opens the forms spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_COMPANY_FORMS_EDIT_REQUESTED)

    expect(service.machine.current).toBe('companyForms')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it("ignores the flow's inner navigation events, which CompanyFormsFlow handles itself", () => {
    // Opening a form, backing out of the signature form and changing the signatory all move
    // between the flow's own screens. A transition on any of them here would eject the user from
    // the spoke mid-review.
    const service = createService()
    send(service, componentEvents.COMPANY_VIEW_FORM_TO_SIGN)
    send(service, componentEvents.COMPANY_SIGN_FORM_DONE)
    send(service, componentEvents.COMPANY_SIGN_FORM_BACK)
    send(service, componentEvents.COMPANY_FORM_EDIT_SIGNATORY)
    send(service, componentEvents.CANCEL)

    expect(service.machine.current).toBe('companyForms')
  })

  it('returns without an alert when nothing was signed during the visit', () => {
    const service = createService()
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('stays on the forms spoke when the signatory is reassigned from inside it', () => {
    const service = createService()
    send(service, componentEvents.COMPANY_ASSIGN_SIGNATORY_DONE)
    expect(service.machine.current).toBe('companyForms')
  })

  it('surfaces "Documents signed" on leaving after a form was signed', () => {
    const service = createService()
    send(service, componentEvents.COMPANY_MANAGEMENT_COMPANY_FORMS_UPDATED)
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('formsSigned')
  })

  it('ignores the onboarding signature event, which CompanyFormsFlow translates', () => {
    const service = createService()
    send(service, componentEvents.COMPANY_SIGN_FORM)
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    // Nothing was recorded, so leaving must not claim a form was signed.
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })
})

describe('dashboardStateMachine — signatory', () => {
  it('ignores the onboarding completion event, which SignatoryEditForm translates', () => {
    // This is what structurally removes the cross-spoke hazard the companyForms spoke used
    // to guard by omission. company/signatory/assignSignatory/done is raised both by the
    // signatory surface and by DocumentSigner's own assign-signatory step; only saves routed
    // through SignatoryEditForm raise the management event, so only those return here.
    const service = createService('signatory')
    send(service, componentEvents.COMPANY_ASSIGN_SIGNATORY_DONE)

    expect(service.machine.current).toBe('signatory')
  })

  it('returns to the cards with an alert on the management event', () => {
    const service = createService('signatory')
    send(service, componentEvents.COMPANY_MANAGEMENT_SIGNATORY_UPDATED)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('signatoryUpdated')
  })
})

describe('dashboardStateMachine — stateTaxes', () => {
  it('opens the state taxes spoke from the card with its own back header', () => {
    const service = createService('index')
    send(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_EDIT_REQUESTED)

    expect(service.machine.current).toBe('stateTaxes')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it("ignores the flow's inner navigation events, which StateTaxesFlow handles itself", () => {
    // A state's requirements form and rate history both return to the flow's own list, so a
    // CANCEL here would eject the user from the whole spoke whenever they backed out of one state.
    const service = createService('stateTaxes')
    send(service, componentEvents.COMPANY_STATE_TAX_EDIT)
    send(service, componentEvents.COMPANY_STATE_TAX_MANAGE_RATES)
    send(service, componentEvents.CANCEL)

    expect(service.machine.current).toBe('stateTaxes')
  })

  it('stays on the state taxes spoke as states are saved and rates scheduled', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED)
    expect(service.machine.current).toBe('stateTaxes')
  })

  it('surfaces "State tax settings updated" on leaving after a rate was scheduled', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED)
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('stateTaxesUpdated')
  })

  it('ignores the onboarding save events, which StateTaxesFlow translates', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.COMPANY_STATE_TAX_UPDATED)
    send(service, componentEvents.COMPANY_STATE_TAX_RATE_SCHEDULED)
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    // Nothing was recorded, so leaving must not claim a change.
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('returns without an alert when nothing was saved during the visit', () => {
    const service = createService('stateTaxes')
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)
    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })
})

describe('dashboardStateMachine — stateTaxesEdit', () => {
  it("opens one state's form from the card menu, remembering the state", () => {
    const service = createService('index')
    sendWithPayload(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_STATE_EDIT_REQUESTED, {
      state: 'CA',
    })

    expect(service.machine.current).toBe('stateTaxesEdit')
    expect(service.context.stateTaxesState).toBe('CA')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('returns to the cards with "State tax settings updated" once the state is saved', () => {
    const service = createService('stateTaxesEdit')
    send(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('stateTaxesUpdated')
  })

  it('returns without an alert on the back header', () => {
    const service = createService('stateTaxesEdit')
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })

  it('stays put on a generic CANCEL and the onboarding save event, which StateTaxesEditForm translates', () => {
    const service = createService('stateTaxesEdit')
    send(service, componentEvents.CANCEL)
    send(service, componentEvents.COMPANY_STATE_TAX_UPDATED)

    expect(service.machine.current).toBe('stateTaxesEdit')
  })
})

describe('dashboardStateMachine — stateTaxesRates', () => {
  it("opens one state's rate history from the card menu, remembering the state", () => {
    const service = createService('index')
    sendWithPayload(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_RATES_REQUESTED, {
      state: 'WY',
    })

    expect(service.machine.current).toBe('stateTaxesRates')
    expect(service.context.stateTaxesState).toBe('WY')
    expect(service.context.header).toMatchObject({
      type: 'minimal',
      back: { event: componentEvents.COMPANY_DASHBOARD_BACK },
    })
  })

  it('stays open as rates are scheduled and surfaces the alert on leaving', () => {
    const service = createService('stateTaxesRates')
    send(service, componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED)

    expect(service.machine.current).toBe('stateTaxesRates')
    expect(service.context.successAlert).toBeNull()

    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBe('stateTaxesUpdated')
  })

  it('returns without an alert when no rate was scheduled', () => {
    const service = createService('stateTaxesRates')
    send(service, componentEvents.COMPANY_DASHBOARD_BACK)

    expect(service.machine.current).toBe('index')
    expect(service.context.successAlert).toBeNull()
  })
})
