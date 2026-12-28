import { createMachine } from 'robot3'
import { useState } from 'react'
import { viewPaymentBreadcrumbsNodes, viewPaymentMachine } from './viewPaymentMachine'
import {
  PaymentHistoryContextual,
  type ViewPaymentFlowContextInterface,
  type ViewPaymentFlowProps,
} from './ViewPaymentFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'
import type { FlowBreadcrumb } from '@/components/Common/FlowBreadcrumbs/FlowBreadcrumbsTypes'
import { buildBreadcrumbs, updateBreadcrumbs } from '@/helpers/breadcrumbHelpers'

const EMPTY_BREADCRUMBS: FlowBreadcrumb[] = []

/**
 * Props for the flow-internal {@link ViewPaymentInternalFlow}, which layers a parent flow's
 * prefix breadcrumbs on top of the public {@link ViewPaymentFlowProps}.
 *
 * @internal
 */
export interface ViewPaymentInternalFlowProps extends ViewPaymentFlowProps {
  /**
   * Breadcrumbs prepended to the flow's own breadcrumb trail. Set by a parent flow (e.g.
   * `PaymentFlow`) so the breadcrumb history remains coherent across the handoff.
   */
  prefixBreadcrumbs?: FlowBreadcrumb[]
}

/**
 * Guided flow to inspect a contractor payment group's history and drill into an individual
 * contractor's payment statement.
 *
 * @remarks
 * This is the inner flow that powers the view-payment spoke of `ContractorManagement.PaymentFlow`.
 * Render it directly when you have built your own payments landing page and want to hand the user
 * off to the standard payment-viewing experience without re-implementing it. The flow renders a
 * breadcrumb trail between the history and statement screens, and lets the user cancel an individual payment from the history screen.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `contractor/payments/view/details` | Fired when the user views a specific contractor payment | `{ contractor: Contractor \| undefined, contractorUuid: string, paymentGroupId: string }` — `contractor` is `undefined` if the contractor is not found in the loaded list; use `contractorUuid` to identify them |
 * | `contractor/payments/cancel` | Fired when an individual contractor payment is cancelled | `{ paymentId: string }` — the individual contractor payment UUID, not the payment group UUID |
 * | `breadcrumb/navigate` | Fired when the user clicks a breadcrumb to navigate back | `{ key: string, onNavigate: (ctx) => ctx }` |
 *
 * @components
 * - {@link PaymentHistory}
 * - {@link PaymentStatement}
 *
 * @param props - See {@link ViewPaymentFlowProps}.
 * @returns The composed view-payment flow.
 * @public
 *
 * @example
 * ```tsx title="App.tsx"
 * import { ContractorManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   const navigate = useNavigate()
 *
 *   return (
 *     <ContractorManagement.ViewPaymentFlow
 *       paymentId="0987fcea-7b59-4907-a301-f232b5aff508"
 *       onEvent={eventType => {
 *         if (eventType === 'contractor/payments/cancel') {
 *           navigate('/contractor-payments')
 *         }
 *       }}
 *     />
 *   )
 * }
 * ```
 */
export function ViewPaymentFlow(props: ViewPaymentFlowProps) {
  return <ViewPaymentInternalFlow {...props} />
}

/**
 * Flow-internal entry point for {@link ViewPaymentFlow} that additionally accepts
 * flow-injected `prefixBreadcrumbs`. Partners use {@link ViewPaymentFlow}; `PaymentFlow` renders
 * this directly to prepend its own breadcrumb trail.
 *
 * @internal
 */
export function ViewPaymentInternalFlow(props: ViewPaymentInternalFlowProps) {
  // Remount and reset all state if paymentId ever changes
  return <ViewPaymentFlowMachine key={props.paymentId} {...props} />
}

function ViewPaymentFlowMachine({
  paymentId,
  onEvent,
  prefixBreadcrumbs = EMPTY_BREADCRUMBS,
  dictionary,
}: ViewPaymentInternalFlowProps) {
  useFlowDictionary(dictionary)
  // Built once via a lazy useState initializer. If the paymentId ever changes,
  // remount the entire component to reset all state, not just the state machine.
  const [viewPaymentFlow] = useState(() => {
    const baseBreadcrumbs = buildBreadcrumbs(viewPaymentBreadcrumbsNodes)
    const breadcrumbs = Object.fromEntries(
      Object.entries(baseBreadcrumbs).map(([stateKey, trail]) => [
        stateKey,
        [...prefixBreadcrumbs, ...trail],
      ]),
    )

    const initialBreadcrumbContext = updateBreadcrumbs('history', {
      header: {
        type: 'breadcrumbs' as const,
        breadcrumbs,
      },
    })

    return createMachine(
      'history',
      viewPaymentMachine,
      (initialContext: ViewPaymentFlowContextInterface) => ({
        ...initialContext,
        ...initialBreadcrumbContext,
        component: PaymentHistoryContextual,
        currentPaymentId: paymentId,
      }),
    )
  })

  return <Flow machine={viewPaymentFlow} onEvent={onEvent} />
}
