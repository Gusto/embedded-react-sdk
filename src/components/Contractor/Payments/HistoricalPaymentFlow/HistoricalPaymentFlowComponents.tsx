import { CreateHistoricalPayment } from '../CreateHistoricalPayment/CreateHistoricalPayment'
import { HistoricalPaymentSummary } from '../HistoricalPaymentSummary/HistoricalPaymentSummary'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link HistoricalPaymentFlow}.
 *
 * @public
 */
export interface HistoricalPaymentFlowProps extends Omit<
  BaseComponentInterface<never>,
  'dictionary'
> {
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
export interface HistoricalPaymentFlowContextInterface extends FlowContextInterface {
  companyId: string
  createdPaymentGroupId?: string
}

/** @internal */
export function CreateHistoricalPaymentContextual() {
  const { companyId, onEvent } = useFlow<HistoricalPaymentFlowContextInterface>()
  return <CreateHistoricalPayment onEvent={onEvent} companyId={ensureRequired(companyId)} />
}

/** @internal */
export function HistoricalPaymentSummaryContextual() {
  const { createdPaymentGroupId, companyId, onEvent } =
    useFlow<HistoricalPaymentFlowContextInterface>()

  return (
    <HistoricalPaymentSummary
      onEvent={onEvent}
      paymentGroupId={ensureRequired(createdPaymentGroupId)}
      companyId={ensureRequired(companyId)}
    />
  )
}
