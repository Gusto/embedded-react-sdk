import { PaymentHistory } from '../PaymentHistory/PaymentHistory'
import { PaymentStatement } from '../PaymentStatement/PaymentStatement'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link ViewPaymentFlow}.
 *
 * @public
 */
export interface ViewPaymentFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** Identifier of the payment group to inspect. */
  paymentId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/** @internal */
export interface ViewPaymentFlowContextInterface extends FlowContextInterface {
  currentPaymentId?: string
  currentContractorUuid?: string
}

/** @internal */
export function PaymentHistoryContextual() {
  const { currentPaymentId, onEvent } = useFlow<ViewPaymentFlowContextInterface>()
  return <PaymentHistory onEvent={onEvent} paymentId={ensureRequired(currentPaymentId)} />
}

/** @internal */
export function PaymentStatementContextual() {
  const { currentPaymentId, currentContractorUuid, onEvent } =
    useFlow<ViewPaymentFlowContextInterface>()
  return (
    <PaymentStatement
      onEvent={onEvent}
      paymentGroupId={ensureRequired(currentPaymentId)}
      contractorUuid={ensureRequired(currentContractorUuid)}
    />
  )
}
