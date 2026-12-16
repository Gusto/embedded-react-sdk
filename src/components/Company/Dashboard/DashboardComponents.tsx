import { useTranslation } from 'react-i18next'
import { Dashboard, type DashboardTab } from './Dashboard'
import { useViewerSignatoryId } from './ViewerSignatoryContext'
import { IndustryEditForm } from '@/components/Company/Industry/management/IndustryEditForm'
import { LocationsFlow } from '@/components/Company/Locations/LocationsFlow'
import { LocationAddForm } from '@/components/Company/Locations/management/LocationAddForm'
import { FederalTaxesEditForm } from '@/components/Company/FederalTaxes/management/FederalTaxesEditForm'
import { BankAccountFlow } from '@/components/Company/BankAccount/BankAccountFlow'
import { PayScheduleFlow } from '@/components/Company/PaySchedule/management/PayScheduleFlow'
import { StateTaxesFlow } from '@/components/Company/StateTaxes/StateTaxesFlow'
import { StateTaxesEditForm } from '@/components/Company/StateTaxes/management/StateTaxesEditForm'
import { TaxRateManagement } from '@/components/Company/StateTaxes/TaxRateManagement'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { TaxPaymentsFlow } from '@/components/Company/TaxPayments'
import { SignatoryEditForm } from '@/components/Company/AssignSignatory/management/SignatoryEditForm'
import { CompanyFormsFlow } from '@/components/Company/DocumentSigner/CompanyFormsFlow'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import { useComponentContext } from '@/contexts/ComponentAdapter/useComponentContext'
import { ensureRequired } from '@/helpers/ensureRequired'
import { useI18n } from '@/i18n'
import { componentEvents } from '@/shared/constants'

/** @internal */
type DashboardSuccessAlert =
  | 'industryUpdated'
  | 'federalTaxesUpdated'
  | 'locationsUpdated'
  | 'bankAccountUpdated'
  | 'stateTaxesUpdated'
  | 'signatoryUpdated'
  | 'formsSigned'

/** @internal */
export interface DashboardContextInterface extends FlowContextInterface {
  /** The associated company identifier. */
  companyId: string
  /** Which success alert to surface above the dashboard cards, or `null` to clear it. */
  successAlert?: DashboardSuccessAlert | null
  /**
   * Alert to surface once the user leaves the current spoke. Spokes whose saves
   * happen mid-flow — `Locations`, where a company usually adds several addresses
   * in one visit, or `BankAccount`, where adding an account and verifying its
   * micro-deposits are separate steps — record the alert here instead of returning
   * to the dashboard on each save, since transitioning would eject the user from
   * the spoke.
   */
  pendingAlert?: DashboardSuccessAlert | null
  /** Persists the active Dashboard tab across spokes so Back returns to the
   *  originating tab instead of resetting to company details. */
  selectedTab?: DashboardTab
  /**
   * Identifier of the company's current signatory, recorded when the Signatory
   * card requests an edit. `AssignSignatory` needs it to amend that record:
   * without one its create form treats the submit as a fresh assignment and
   * deletes the existing signatory before creating a replacement.
   */
  signatoryId?: string
  /**
   * Two-letter code of the state the State taxes card asked to open, recorded when one of its
   * row menu actions is chosen. The state requirements form and the tax rate history are each
   * about a single state, so neither can be mounted from the company alone.
   */
  stateTaxesState?: string
  /** Forwarded to the pay schedule spoke to show the AutoPilot row and its Edit action. */
  enableAutoPilot?: boolean
  /** Forwarded to the pay schedule spoke to show its Manage action. */
  enableMultipleSchedules?: boolean
}

/** @internal */
export function DashboardViewContextual() {
  useI18n('Company.Dashboard')
  const { t } = useTranslation('Company.Dashboard')
  const { companyId, onEvent, successAlert, selectedTab } = useFlow<DashboardContextInterface>()
  const Components = useComponentContext()

  const alertLabels: Record<DashboardSuccessAlert, string> = {
    industryUpdated: t('alerts.industryUpdated'),
    federalTaxesUpdated: t('alerts.federalTaxesUpdated'),
    locationsUpdated: t('alerts.locationsUpdated'),
    bankAccountUpdated: t('alerts.bankAccountUpdated'),
    stateTaxesUpdated: t('alerts.stateTaxesUpdated'),
    signatoryUpdated: t('alerts.signatoryUpdated'),
    formsSigned: t('alerts.formsSigned'),
  }

  return (
    <>
      {successAlert && (
        <Components.Alert
          status="success"
          label={alertLabels[successAlert]}
          onDismiss={() => {
            onEvent(componentEvents.COMPANY_DASHBOARD_ALERT_DISMISSED, null)
          }}
          disableScrollIntoView
        />
      )}
      <Dashboard
        companyId={ensureRequired(companyId)}
        onEvent={onEvent}
        selectedTab={selectedTab}
      />
    </>
  )
}

/** @internal */
export function IndustryContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <IndustryEditForm companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function LocationsContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <LocationsFlow companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function LocationAddContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <LocationAddForm companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function FederalTaxesContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <FederalTaxesEditForm companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function BankAccountContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <BankAccountFlow companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function PayScheduleContextual() {
  const { companyId, onEvent, enableAutoPilot, enableMultipleSchedules } =
    useFlow<DashboardContextInterface>()
  return (
    <PayScheduleFlow
      companyId={ensureRequired(companyId)}
      onEvent={onEvent}
      enableAutoPilot={enableAutoPilot}
      enableMultipleSchedules={enableMultipleSchedules}
    />
  )
}

/** @internal */
export function StateTaxesContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <StateTaxesFlow companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function StateTaxesEditContextual() {
  const { companyId, stateTaxesState, onEvent } = useFlow<DashboardContextInterface>()
  return (
    <StateTaxesEditForm
      companyId={ensureRequired(companyId)}
      state={ensureRequired(stateTaxesState)}
      onEvent={onEvent}
    />
  )
}

/**
 * The tax rate history of one state, opened from the State taxes card.
 *
 * @remarks
 * The history's own Back button raises the generic `CANCEL`, which the dashboard deliberately
 * does not transition on, so it is mapped to the dashboard's back event here. Scheduling a rate is
 * reported as the management update the dashboard acts on.
 *
 * @internal
 */
export function StateTaxesRatesContextual() {
  const { companyId, stateTaxesState, onEvent } = useFlow<DashboardContextInterface>()
  return (
    <TaxRateManagement
      companyId={ensureRequired(companyId)}
      state={ensureRequired(stateTaxesState)}
      onEvent={translateEvents(onEvent, {
        [componentEvents.CANCEL]: componentEvents.COMPANY_DASHBOARD_BACK,
        [componentEvents.COMPANY_STATE_TAX_RATE_SCHEDULED]:
          componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
      })}
    />
  )
}

/** @internal */
export function TaxPaymentsContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  return <TaxPaymentsFlow companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/**
 * Passes the viewer from context rather than the machine, so a change to it reaches the flow,
 * which resets, without recreating the dashboard's machine.
 *
 * @internal
 */
export function CompanyFormsContextual() {
  const { companyId, onEvent } = useFlow<DashboardContextInterface>()
  const viewerSignatoryId = useViewerSignatoryId()
  return (
    <CompanyFormsFlow
      companyId={ensureRequired(companyId)}
      viewerSignatoryId={viewerSignatoryId}
      onEvent={onEvent}
    />
  )
}

/** @internal */
export function AssignSignatoryContextual() {
  const { companyId, signatoryId, onEvent } = useFlow<DashboardContextInterface>()
  return (
    <SignatoryEditForm
      companyId={ensureRequired(companyId)}
      signatoryId={signatoryId}
      onEvent={onEvent}
    />
  )
}
