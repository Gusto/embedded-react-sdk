import { createMachine } from 'robot3'
import { useState } from 'react'
import { dashboardStateMachine } from './dashboardStateMachine'
import { type DashboardContextInterface, DashboardViewContextual } from './DashboardComponents'
import { ViewerSignatoryContext } from './ViewerSignatoryContext'
import { Flow } from '@/components/Flow/Flow'
import type { BaseComponentInterface } from '@/components/Base'
import type { GlobalResourceDictionary } from '@/types/Helpers'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'

/**
 * Props for {@link DashboardFlow}.
 *
 * @alpha
 */
export interface DashboardFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Identifier of the signatory viewing the dashboard. When it matches the company's saved
   * signatory, that user is treated as the signatory on the company forms screen and may sign.
   * Leave unset when the viewer's identity is not known: the forms screen is then review-only,
   * where documents can be read and the signatory changed but not signed. Changing the signatory
   * from that screen does not change this; signing stays bound to this value.
   */
  viewerSignatoryId?: string
  /** Shows the AutoPilot row and its Edit action on the pay schedule screen. */
  enableAutoPilot?: boolean
  /** Shows the Manage action on the pay schedule screen, which opens employee assignment. */
  enableMultipleSchedules?: boolean
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/**
 * Hub for viewing and managing a company's settings.
 *
 * @remarks
 * Renders a tabbed view of a company's settings (Company details, Pay, Taxes, Documents), wires each card's
 * Edit or Manage CTA to the matching company component, and surfaces success alerts at the top of
 * the dashboard after a successful edit. Wraps the dashboard in error and suspense boundaries.
 *
 * This is a hub-and-spoke surface with no terminal step, so it can stay mounted indefinitely. A
 * card's Edit or Manage CTA opens that section's destination beneath a "Back to company settings"
 * header, which is the reliable way back: the single-form destinations —
 * {@link IndustryEditForm}, {@link FederalTaxesEditForm}, {@link LocationAddForm},
 * {@link StateTaxesEditForm} and {@link SignatoryEditForm} — are submit-only, and the others open
 * directly into a form when there is no record yet. The other destinations are
 * {@link LocationsFlow}, {@link BankAccountFlow}, {@link StateTaxesFlow}, {@link TaxRateManagement},
 * {@link CompanyFormsFlow}, {@link TaxPaymentsFlow} and `CompanyManagement.PayScheduleFlow`. The
 * State taxes card opens {@link StateTaxesFlow} from Manage, and one state's
 * {@link StateTaxesEditForm} or {@link TaxRateManagement} directly from that state's menu.
 *
 * Every card is also exported on its own (see the components below), as are the destinations
 * listed above and the tabbed {@link Dashboard} layout without the navigation. Cards own no
 * navigation, so using a bare card means owning the swap to its destination, any success alerts,
 * and cross-component state yourself.
 *
 * Requires the `companySettingsDashboard` unstable feature flag; mounting it without the flag
 * throws.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/management/industry/editRequested` | Fired when "Edit" is clicked on the Industry card | `{ companyId: string }` |
 * | `company/industry/selected` | Fired after an industry is saved, immediately before `company/management/industry/updated` | The updated `industry` |
 * | `company/management/industry/updated` | Fired after an industry is saved; the dashboard returns to the cards and surfaces the "Industry updated" alert | The updated `industry` |
 * | `company/management/locations/editRequested` | Fired when "Manage" is clicked on the Locations card | `{ companyId: string }` |
 * | `company/management/locations/addRequested` | Fired when "Add address" is clicked on the Locations card; the add address form opens | `{ companyId: string }` |
 * | `company/location/add` | Fired when "Add location" is clicked on the manage screen; the manage screen stays open | — |
 * | `company/location/add/done` | Fired after a new location is created; the manage screen stays open | Created `Location` entity |
 * | `company/location/edit` | Fired when a location's "Edit" menu item is chosen; the manage screen stays open | — |
 * | `company/location/edit/done` | Fired after a location is updated; the manage screen stays open | Updated `Location` entity |
 * | `company/management/locations/updated` | Fired after a location is created or updated; the manage screen stays open | The created or updated `Location` entity |
 * | `company/management/bankAccount/editRequested` | Fired when "Manage" or "Add bank account" is clicked on the Bank account card | `{ companyId: string }` |
 * | `company/bankAccount/change` | Fired when "Change bank account" is clicked on the manage screen; the manage screen stays open | — |
 * | `company/bankAccount/created` | Fired after a bank account is created; the manage screen stays open | Created `CompanyBankAccount` entity |
 * | `company/bankAccount/verify` | Fired when "Verify bank account" is clicked; the manage screen stays open | The `CompanyBankAccount` being verified |
 * | `company/bankAccount/verified` | Fired after micro-deposits are verified; the manage screen stays open | Verified `CompanyBankAccount` entity |
 * | `company/management/bankAccount/updated` | Fired after a bank account is created or verified; the manage screen stays open | The created or verified `CompanyBankAccount` entity |
 * | `company/management/federalTaxes/editRequested` | Fired when "Edit" is clicked on the Federal taxes card | `{ companyId: string }` |
 * | `company/federalTaxes/updated` | Fired after a federal-taxes save succeeds, first of its three events | Updated `FederalTaxDetails` entity |
 * | `company/federalTaxes/done` | Fired after a federal-taxes save succeeds, last of its three events | — |
 * | `company/management/federalTaxes/updated` | Fired after a federal-taxes save succeeds; the dashboard returns to the cards and surfaces the "Federal tax settings updated" alert | Updated `FederalTaxDetails` entity |
 * | `company/management/paySchedule/editRequested` | Fired when "Manage" or "Add pay schedule" is clicked on the Pay schedules card | `{ companyId: string }` |
 * | `paySchedule/update` | Fired when a schedule's "Edit" is clicked on the manage screen; the manage screen stays open | `{ uuid: string }` |
 * | `paySchedule/updated` | Fired after a schedule is saved; the manage screen stays open | Updated `PayScheduleShow` entity |
 * | `paySchedule/created` | Fired after a schedule is created, when the company had none; the manage screen stays open | Created `PayScheduleShow` entity |
 * | `paySchedule/management/manageAssignment` | Fired when "Manage" is clicked on the manage screen; the manage screen stays open | — |
 * | `paySchedule/management/assignment/assigned` | Fired after employee assignment is saved; the manage screen stays open | The updated `PayScheduleAssignment` |
 * | `paySchedule/management/autoPilotEnabled` | Fired after AutoPilot is enabled for a schedule; the manage screen stays open | Updated `PayScheduleShow` entity |
 * | `paySchedule/management/autoPilotDisabled` | Fired after AutoPilot is disabled for a schedule; the manage screen stays open | Updated `PayScheduleShow` entity |
 * | `company/management/stateTaxes/editRequested` | Fired when "Manage" is clicked on the State taxes card | `{ companyId: string }` |
 * | `company/management/stateTaxes/stateEditRequested` | Fired when a state's setup action is chosen from its menu on the State taxes card; that state's requirements form opens | `{ companyId: string, state: string }` |
 * | `company/management/stateTaxes/ratesRequested` | Fired when "Manage tax rates" is chosen from a state's menu on the State taxes card; that state's tax rate history opens | `{ companyId: string, state: string }` |
 * | `company/stateTaxes/edit` | Fired when a state is selected for editing on the manage screen; the manage screen stays open | `{ state: string }` |
 * | `company/stateTaxes/manageRates` | Fired when a state's tax rate history is opened; the manage screen stays open | `{ state: string }` |
 * | `company/stateTaxes/updated` | Fired after a state's requirements are saved; the manage screen stays open | The saved state and requirement sets, echoed because the API returns no body |
 * | `company/stateTaxes/rateScheduled` | Fired after a future-dated tax rate is scheduled from a state's tax rate history; the manage screen stays open | `{ state: string, key: string, effectiveFrom: string, requirements: { key: string, value: string }[] }` |
 * | `company/management/stateTaxes/updated` | Fired after a state's requirements are saved or a rate is scheduled; the manage screen stays open | The same payload as the event it accompanies |
 * | `company/management/taxPayments/editRequested` | Fired when "Manage" is clicked on the Tax payments card | `{ companyId: string }` |
 * | `company/taxPayments/view` | Fired when a tax payment is selected on the manage screen; the manage screen stays open | `{ taxPaymentId: string }` |
 * | `company/taxPayments/back` | Fired when the user returns from a tax payment to the manage screen; the manage screen stays open | — |
 * | `company/management/signatory/editRequested` | Fired when "Edit" or "Assign signatory" is clicked on the Signatory card | `{ companyId: string, signatoryId?: string }` |
 * | `company/signatory/assignSignatory/modeUpdated` | Fired when the user switches between assigning a signatory directly and inviting one; the assign screen stays open | The selected mode (`'createSignatory'` or `'inviteSignatory'`) |
 * | `company/signatory/created` | Fired after a signatory is created. From the Signatory card the assign screen stays open; from the documents screen it returns to the document list | Created `Signatory` entity |
 * | `company/signatory/updated` | Fired after a signatory is updated. From the Signatory card the assign screen stays open; from the documents screen it returns to the document list | Updated `Signatory` entity |
 * | `company/signatory/invited` | Fired after a signatory invitation is sent. From the Signatory card the assign screen stays open; from the documents screen it returns to the document list | The invited `Signatory` |
 * | `company/signatory/assignSignatory/done` | Fired once a signatory is assigned either way. From the documents screen the document list stays open | — |
 * | `company/management/signatory/updated` | Fired once a signatory is assigned from the Signatory card; the dashboard returns to the cards and surfaces the "Signatory updated" alert | — |
 * | `company/management/companyForms/editRequested` | Fired when "Manage" is clicked on the Documents card | `{ companyId: string }` |
 * | `company/forms/view` | Fired when a form is selected for signing on the manage screen; the manage screen stays open | The selected `Form` |
 * | `company/forms/editSignatory` | Fired when the user chooses to change the signatory on the manage screen; the manage screen opens its own assign-signatory step | The current `Signatory` |
 * | `company/forms/sign/signForm` | Fired after a form is signed; the manage screen stays open | The signed `Form` |
 * | `company/forms/sign/done` | Fired when the signature step closes; the manage screen stays open | — |
 * | `company/forms/sign/back` | Fired when the user leaves the signature form; the manage screen stays open | — |
 * | `company/management/companyForms/updated` | Fired after a form is signed; the manage screen stays open | The signed `Form` |
 * | `company/dashboard/tabChange` | Fired when the user switches dashboard tabs | `{ tab: 'companyDetails' \| 'pay' \| 'taxes' \| 'documents' }` |
 * | `company/dashboard/back` | Fired when the user clicks "Back to company settings" on a spoke; the dashboard returns to the cards. Leaving the locations, bank account, state taxes or documents screen surfaces that section's success alert if something was saved or signed during the visit | — |
 * | `company/dashboard/alertDismissed` | Fired when the user dismisses a top-of-dashboard success alert | — |
 *
 * @components
 * - {@link Dashboard}
 * - {@link IndustryCard}
 * - {@link IndustryEditForm}
 * - {@link LocationsCard}
 * - {@link LocationsFlow}
 * - {@link LocationAddForm}
 * - {@link BankAccountCard}
 * - {@link BankAccountFlow}
 * - {@link PaySchedulesCard}
 * - {@link FederalTaxesCard}
 * - {@link FederalTaxesEditForm}
 * - {@link StateTaxesCard}
 * - {@link StateTaxesEditForm}
 * - {@link StateTaxesFlow}
 * - {@link TaxPaymentsCard}
 * - {@link TaxPaymentsFlow}
 * - {@link SignatoryCard}
 * - {@link SignatoryEditForm}
 * - {@link CompanyFormsCard}
 * - {@link CompanyFormsFlow}
 *
 * @param props - See {@link DashboardFlowProps}.
 * @returns The tabbed dashboard with internal navigation between cards and edit screens.
 * @alpha
 * @group Flow components
 *
 * @example
 * ```tsx title="App.tsx"
 * import { CompanyManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <CompanyManagement.DashboardFlow
 *       companyId="4b3f930f-82cd-48a8-b797-798686e12e5e"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export const DashboardFlow = ({
  companyId,
  onEvent,
  viewerSignatoryId,
  enableAutoPilot,
  enableMultipleSchedules,
  dictionary,
}: DashboardFlowProps) => {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })
  useFlowDictionary(dictionary)

  // Remount and reset all state if the company or a capability toggle ever changes. The machine
  // reads them only when it is built, so a change needs a new machine.
  return (
    <DashboardFlowMachine
      key={`${companyId}:${String(enableAutoPilot)}:${String(enableMultipleSchedules)}`}
      companyId={companyId}
      onEvent={onEvent}
      viewerSignatoryId={viewerSignatoryId}
      enableAutoPilot={enableAutoPilot}
      enableMultipleSchedules={enableMultipleSchedules}
    />
  )
}

function DashboardFlowMachine({
  companyId,
  onEvent,
  viewerSignatoryId,
  enableAutoPilot,
  enableMultipleSchedules,
}: DashboardFlowProps) {
  // Built once via a lazy useState initializer so a re-render never restarts the dashboard from
  // its index view.
  const [dashboardMachine] = useState(() =>
    createMachine('index', dashboardStateMachine, (initialContext: DashboardContextInterface) => ({
      ...initialContext,
      component: DashboardViewContextual,
      companyId,
      enableAutoPilot,
      enableMultipleSchedules,
    })),
  )

  return (
    <ViewerSignatoryContext.Provider value={viewerSignatoryId}>
      <Flow machine={dashboardMachine} onEvent={onEvent} />
    </ViewerSignatoryContext.Provider>
  )
}
