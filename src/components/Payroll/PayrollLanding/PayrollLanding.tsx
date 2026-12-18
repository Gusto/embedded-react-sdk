import { useState } from 'react'
import { createMachine } from 'robot3'
import type { ConfirmWireDetailsComponentType } from '../ConfirmWireDetails/ConfirmWireDetails'
import { payrollLandingMachine, payrollLandingBreadcrumbNodes } from './payrollLandingStateMachine'
import {
  PayrollLandingTabsContextual,
  type PayrollLandingFlowContextInterface,
  type PayrollLandingFlowProps,
} from './PayrollLandingFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useComponentDictionary } from '@/i18n'
import { buildBreadcrumbs } from '@/helpers/breadcrumbHelpers'

/**
 * Props for {@link PayrollLanding}.
 *
 * @public
 */
export interface PayrollLandingProps extends BaseComponentInterface<'Payroll.PayrollLanding'> {
  /** The associated company identifier. */
  companyId: string
  /** Whether to show reimbursement fields throughout the landing flow. Defaults to `true`. */
  withReimbursements?: boolean
  /** Whether to show the off-cycle payroll call-to-action. Defaults to `true`. */
  withOffcyclePayroll?: boolean
  /** Custom component that replaces the default wire details confirmation UI. */
  ConfirmWireDetailsComponent?: ConfirmWireDetailsComponentType
  /** When `true`, displays a dismissible success alert indicating a payroll was cancelled. */
  showPayrollCancelledAlert?: boolean
}

/**
 * Main landing surface for payroll operations, with tabs for running payroll and
 * viewing payroll history, plus inline navigation to a payroll's overview and receipt.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `runPayroll/selected` | User selected a payroll to run | `{ payrollUuid: string, payPeriod: object }` |
 * | `transition/payrollSelected` | User selected a transition payroll to run from the payroll list | `{ payrollUuid: string, payPeriod: object }` |
 * | `payroll/review` | User selected a calculated payroll to review | `{ payrollUuid: string, payPeriod: object }` |
 * | `payroll/skipped` | A payroll was skipped | `{ payrollId: string }` |
 * | `payroll/deleted` | A cancellable off-cycle payroll was deleted | `{ payrollId: string }` |
 * | `runPayroll/offCycle/start` | User clicked the Run off-cycle call-to-action | — |
 * | `transition/runPayroll` | User chose to run an unprocessed transition payroll from the Transition Payroll Alert | `{ payrollUuid?: string, startDate: string, endDate: string, payScheduleUuid?: string }` |
 * | `transition/payrollSkipped` | User skipped an unprocessed transition payroll from the Transition Payroll Alert | `{ payrollUuid?: string, startDate: string, endDate: string, payScheduleUuid?: string }` |
 * | `runPayroll/summary/viewed` | User opened a payroll's summary view | `{ payrollId: string }` |
 * | `runPayroll/receipt/viewed` | User opened a payroll's receipt view | `{ payrollId: string }` |
 * | `runPayroll/blockers/viewAll` | User opened the full list of payroll blockers | — |
 * | `runPayroll/cancelled` | A payroll was cancelled | `{ payrollId: string, result: object }` |
 * | `runPayroll/notCalculated/backToList` | User returns to the payroll list from a payroll that is no longer calculated | — |
 * | `runPayroll/cancelled/alertDismissed` | User dismissed the payroll-cancelled success alert | — |
 *
 * When unprocessed transition pay periods exist, the landing surface renders a Transition
 * Payroll Alert. It looks ahead 90 days for upcoming transition periods and lists every one
 * that hasn't been run, grouped by pay schedule, with run and skip actions on each row.
 * Clicking Run emits `transition/runPayroll`. If the payroll is already calculated, the button
 * reads Review and submit and emits `payroll/review` instead, like the payroll list.
 * Skipping opens a confirmation dialog — warning that employees will not be paid for the
 * period — then skips the payroll and emits `transition/payrollSkipped`. Transition pay
 * periods should be resolved (run or skipped) before regular payrolls are run; the Gusto API
 * may reject regular payrolls while unresolved transition periods exist.
 *
 * `PayrollLanding` emits these events but doesn't change screens on them. `PayrollFlow`
 * handles the routing for you. If you render `PayrollLanding` yourself, route on these events:
 *
 * - `transition/runPayroll` (alert) or `transition/payrollSelected` (payroll list): render
 *   {@link TransitionConfiguration} with the event's `payrollUuid` as `payrollId`.
 * - `transition/configured` (from `TransitionConfiguration`): render
 *   {@link PayrollExecutionFlow} for the same payroll.
 * - `runPayroll/selected`: render `PayrollExecutionFlow` for the event's `payrollUuid`.
 * - `payroll/review`: render `PayrollExecutionFlow` for the event's `payrollUuid` with
 *   `initialState="overview"`. Calculated transition payrolls use this event too.
 *
 * @param props - See {@link PayrollLandingProps}.
 * @returns The payroll landing flow.
 * @public
 */
export function PayrollLanding(props: PayrollLandingProps) {
  return (
    <BaseComponent {...props}>
      <PayrollLandingFlow {...props} />
    </BaseComponent>
  )
}

function PayrollLandingFlow({ dictionary, ...props }: PayrollLandingFlowProps) {
  useComponentDictionary('Payroll.PayrollLanding', dictionary)

  // Remount and reset all state if companyId ever changes.
  return <PayrollLandingMachine key={props.companyId} {...props} />
}

function PayrollLandingMachine({
  companyId,
  onEvent,
  withReimbursements = true,
  withOffcyclePayroll = true,
  ConfirmWireDetailsComponent,
  showPayrollCancelledAlert,
}: Omit<PayrollLandingFlowProps, 'dictionary'>) {
  // Built once via a lazy useState initializer. Everything but `companyId` only seeds the initial
  // context: a fresh `ConfirmWireDetailsComponent` reference on every render would otherwise
  // rebuild the machine and drop the user back to the first tab.
  const [machine] = useState(() =>
    createMachine(
      'tabs',
      payrollLandingMachine,
      (initialContext: PayrollLandingFlowContextInterface) => ({
        ...initialContext,
        component: PayrollLandingTabsContextual,
        companyId,
        selectedTab: 'run-payroll',
        withReimbursements,
        withOffcyclePayroll,
        ConfirmWireDetailsComponent,
        header: {
          type: 'breadcrumbs' as const,
          breadcrumbs: buildBreadcrumbs(payrollLandingBreadcrumbNodes),
        },
        showPayrollCancelledAlert,
      }),
    ),
  )

  return <Flow onEvent={onEvent} machine={machine} />
}
