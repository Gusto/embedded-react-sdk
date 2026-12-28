import { TaxPaymentsList } from '../TaxPaymentsList/TaxPaymentsList'
import { TaxPaymentDetail } from '../TaxPaymentDetail/TaxPaymentDetail'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link TaxPaymentsFlow}.
 *
 * @public
 */
export interface TaxPaymentsFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** Identifier of the company whose tax payments are shown. */
  companyId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/** @internal */
export interface TaxPaymentsFlowContextInterface extends FlowContextInterface {
  companyId: string
  currentTaxPaymentId?: string
}

/** @internal */
export function TaxPaymentsListContextual() {
  const { companyId, onEvent } = useFlow<TaxPaymentsFlowContextInterface>()
  return <TaxPaymentsList companyId={ensureRequired(companyId)} onEvent={onEvent} />
}

/** @internal */
export function TaxPaymentDetailContextual() {
  const { companyId, currentTaxPaymentId, onEvent } = useFlow<TaxPaymentsFlowContextInterface>()
  return (
    <TaxPaymentDetail
      companyId={ensureRequired(companyId)}
      taxPaymentId={ensureRequired(currentTaxPaymentId)}
      onEvent={onEvent}
    />
  )
}
