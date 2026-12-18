import { createMachine } from 'robot3'
import { useState } from 'react'
import { paymentFlowBreadcrumbsNodes, paymentMachine } from './paymentStateMachine'
import {
  PaymentListContextual,
  type PaymentFlowContextInterface,
  type PaymentFlowProps,
} from './PaymentFlowComponents'
import { Flow } from '@/components/Flow/Flow'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'
import { buildBreadcrumbs } from '@/helpers/breadcrumbHelpers'

/**
 * Hub for creating and managing contractor payments for a company.
 *
 * @remarks
 * Composes the contractor payment blocks into a complete experience with breadcrumb navigation between the payments list and three sub-flows: `CreatePaymentFlow` to create a payment and review its summary, `ViewPaymentFlow` to inspect a payment group's history and individual contractor statements, and `HistoricalPaymentFlow` to record a payment that was made outside of Gusto. Also routes into the information-requests flow when a payment-related request needs a response, and surfaces wire-transfer confirmation alerts after a wire details submission.
 *
 * Events emitted by the blocks bubble up through the single `onEvent` handler.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `contractor/payments/create` | Fired when the user chooses to create a new payment | — |
 * | `contractor/historicalPayments/create` | Fired when the user chooses to record a historical payment | — |
 * | `contractor/payments/edit` | Fired when the edit modal is opened for a contractor | — |
 * | `contractor/payments/update` | Fired when a contractor's payment values are updated locally | The updated form values (hours, wage, bonus, reimbursement, payment method, etc.) |
 * | `contractor/payments/preview` | Fired when the preview API call succeeds | The contractor payment group preview response |
 * | `contractor/payments/backToEdit` | Fired when the user returns from preview to continue editing | — |
 * | `contractor/payments/created` | Fired when a payment group is successfully created | The created `ContractorPaymentGroup` |
 * | `contractor/payments/view` | Fired when the user selects a payment group to view | `{ paymentId: string }` |
 * | `contractor/payments/view/details` | Fired when the user views a specific contractor payment | `{ contractor: Contractor, paymentGroupId: string }` |
 * | `contractor/payments/cancel` | Fired when an individual contractor payment is cancelled | `{ paymentId: string }` |
 * | `contractor/payments/exit` | Fired when the user completes the payment flow | — |
 * | `contractor/historicalPayments/edit` | Fired when the edit modal is opened for a contractor | — |
 * | `contractor/historicalPayments/update` | Fired when a contractor's payment values are updated locally | The updated form values (hours, wage, bonus, reimbursement, payment method, etc.) |
 * | `contractor/historicalPayments/preview` | Fired when the preview API call succeeds | The contractor payment group preview response |
 * | `contractor/historicalPayments/backToEdit` | Fired when the user returns from preview to continue editing | — |
 * | `contractor/historicalPayments/created` | Fired when a historical payment group is successfully created | The created `ContractorPaymentGroup` |
 * | `contractor/historicalPayments/exit` | Fired when the user is done reviewing a recorded historical payment; the flow returns to the payments list | — |
 * | `contractor/payments/rfi/respond` | Fired when the user clicks to respond to a pending information request | — |
 * | `payroll/wire/form/done` | Fired when wire transfer details are submitted | `{ wireInRequest: WireInRequest, confirmationAlert: { title: string, content?: string } }` |
 * | `informationRequest/form/done` | Fired when the information-requests flow completes | — |
 * | `informationRequest/form/cancel` | Fired when the information-requests flow is cancelled | — |
 * | `breadcrumb/navigate` | Fired when the user clicks a breadcrumb to navigate back | `{ key: string, onNavigate: (ctx) => ctx }` |
 *
 * @components
 * - {@link PaymentsList}
 * - {@link CreatePaymentFlow}
 * - {@link ViewPaymentFlow}
 * - {@link HistoricalPaymentFlow}
 * - {@link InformationRequests.InformationRequestsFlow | InformationRequestsFlow}
 *
 * @param props - See {@link PaymentFlowProps}.
 * @returns The multi-step contractor payments workflow.
 * @public
 *
 * @example
 * ```tsx title="App.tsx"
 * import { ContractorManagement } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <ContractorManagement.PaymentFlow
 *       companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *       onEvent={() => {}}
 *     />
 *   )
 * }
 * ```
 */
export const PaymentFlow = ({ dictionary, ...props }: PaymentFlowProps) => {
  useFlowDictionary(dictionary)
  return <PaymentFlowMachine key={props.companyId} {...props} />
}

function PaymentFlowMachine({ companyId, onEvent }: Omit<PaymentFlowProps, 'dictionary'>) {
  const [paymentFlow] = useState(() =>
    createMachine('landing', paymentMachine, (initialContext: PaymentFlowContextInterface) => ({
      ...initialContext,
      component: PaymentListContextual,
      companyId,
      header: {
        type: 'breadcrumbs' as const,
        breadcrumbs: buildBreadcrumbs(paymentFlowBreadcrumbsNodes),
      },
    })),
  )
  return <Flow machine={paymentFlow} onEvent={onEvent} />
}
