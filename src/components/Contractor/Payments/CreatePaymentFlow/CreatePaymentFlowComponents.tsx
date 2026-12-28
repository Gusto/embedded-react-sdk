import { CreatePayment } from '../CreatePayment/CreatePayment'
import { PaymentSummaryInternal } from '../PaymentSummary/PaymentSummary'
import type { InternalAlert, PaymentSummaryAlertKey } from '../types'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link CreatePaymentFlow}.
 *
 * @public
 */
export interface CreatePaymentFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/** @internal */
export interface CreatePaymentFlowContextInterface extends FlowContextInterface {
  companyId: string
  createdPaymentGroupId?: string
  alerts?: InternalAlert<PaymentSummaryAlertKey>[]
}

/** @internal */
export function CreatePaymentContextual() {
  const { companyId, onEvent } = useFlow<CreatePaymentFlowContextInterface>()
  return <CreatePayment onEvent={onEvent} companyId={ensureRequired(companyId)} />
}

/** @internal */
export function PaymentSummaryContextual() {
  const { createdPaymentGroupId, companyId, onEvent, alerts } =
    useFlow<CreatePaymentFlowContextInterface>()

  return (
    <PaymentSummaryInternal
      onEvent={onEvent}
      paymentGroupId={ensureRequired(createdPaymentGroupId)}
      companyId={ensureRequired(companyId)}
      alerts={alerts}
    />
  )
}
