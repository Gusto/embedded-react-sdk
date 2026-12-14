import { useContractorPaymentGroupsGetSuspense } from '@gusto/embedded-api/react-query/contractorPaymentGroupsGet'
import { useContractorsListSuspense } from '@gusto/embedded-api/react-query/contractorsList'
import { useBankAccountsGet } from '@gusto/embedded-api/react-query/bankAccountsGet'
import type { PayrollCreditBlockerType } from '@gusto/embedded-api/models/components/payrollcreditblockertype'
import type { InternalAlert, PaymentSummaryAlertKey } from '../types'
import { PaymentSummaryPresentation } from './PaymentSummaryPresentation'
import { selectDefaultCompanyBankAccount } from '@/helpers/companyBankAccounts'
import { useI18n } from '@/i18n'
import { componentEvents, type EventType } from '@/shared/constants'

/**
 * Props for {@link PaymentSummary}.
 *
 * @public
 */
export interface PaymentSummaryProps {
  /** UUID of the contractor payment group to summarize. */
  paymentGroupId: string
  /** UUID of the company that owns the payment group. */
  companyId: string
  /** Callback invoked when a flow event occurs, e.g. when the user exits. */
  onEvent: (type: EventType, data?: unknown) => void
}

/**
 * Props for the flow-internal {@link PaymentSummaryInternal}, which layers
 * flow-injected alerts on top of the public {@link PaymentSummaryProps}.
 *
 * @internal
 */
export interface PaymentSummaryInternalProps extends PaymentSummaryProps {
  /** Flow-injected alerts (e.g. wire-transfer confirmation). */
  alerts?: InternalAlert<PaymentSummaryAlertKey>[]
}

const findWireInRequestUuid = (
  creditBlockers: PayrollCreditBlockerType[] = [],
): string | undefined => {
  const unresolvedCreditBlocker = creditBlockers.find(blocker => blocker.status === 'unresolved')

  if (!unresolvedCreditBlocker?.unblockOptions) {
    return undefined
  }

  const wireUnblockOption = unresolvedCreditBlocker.unblockOptions.find(
    option => option.unblockType === 'submit_wire',
  )

  if (wireUnblockOption && 'metadata' in wireUnblockOption) {
    return wireUnblockOption.metadata.wireInRequestUuid
  }

  return undefined
}

/**
 * Displays a summary of a created contractor payment group, including payment totals, debit information, contractor details, and wire transfer instructions when required.
 *
 * @remarks
 * Features:
 *
 * - **Success confirmation** — confirms the number of payments scheduled.
 * - **Payment summary** — total amount, debit amount, debit account, debit date, and contractor pay date, plus a per-contractor breakdown.
 * - **Debit account** — shows the company's default bank account.
 * - **Wire transfer confirmation** — when a wire is required, surfaces the wire-details confirmation workflow.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `contractor/payments/exit` | User completes the payment flow. | — |
 * | `payroll/wire/form/done` | Wire transfer details were submitted. | `{ wireInRequest: WireInRequest, confirmationAlert: { title: string, content?: string } }` |
 *
 * @param props - Component props.
 * @returns The rendered payment summary, or `null` when the payment group cannot be loaded.
 * @public
 */
export const PaymentSummary = (props: PaymentSummaryProps) => <PaymentSummaryInternal {...props} />

/**
 * Flow-internal entry point for {@link PaymentSummary} that accepts flow-injected
 * alerts. Partners use {@link PaymentSummary}; flows render this directly.
 *
 * @internal
 */
export const PaymentSummaryInternal = ({
  paymentGroupId,
  companyId,
  onEvent,
  alerts,
}: PaymentSummaryInternalProps) => {
  useI18n('Contractor.Payments.PaymentSummary')

  const { data: paymentGroupData } = useContractorPaymentGroupsGetSuspense({
    contractorPaymentGroupUuid: paymentGroupId,
  })
  const contractorPaymentGroup = paymentGroupData.contractorPaymentGroup

  const { data: contractorList } = useContractorsListSuspense({ companyUuid: companyId })
  const contractors = (contractorList.showContractors || []).filter(
    contractor => contractor.isActive && contractor.onboardingStatus === 'onboarding_completed',
  )

  const { data: bankAccounts } = useBankAccountsGet({ companyId })
  const bankAccount = selectDefaultCompanyBankAccount(bankAccounts?.companyBankAccounts)

  if (!contractorPaymentGroup) {
    return null
  }

  const wireInRequestUuid = findWireInRequestUuid(contractorPaymentGroup.creditBlockers || [])

  const handleDone = () => {
    onEvent(componentEvents.CONTRACTOR_PAYMENT_EXIT)
  }

  return (
    <PaymentSummaryPresentation
      contractorPaymentGroup={contractorPaymentGroup}
      contractors={contractors}
      bankAccount={bankAccount}
      wireInRequestUuid={wireInRequestUuid}
      onDone={handleDone}
      onEvent={onEvent}
      companyId={companyId}
      alerts={alerts}
    />
  )
}
