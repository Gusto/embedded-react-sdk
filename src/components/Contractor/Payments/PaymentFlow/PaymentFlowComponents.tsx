import { PaymentsListInternal } from '../PaymentsList/PaymentsList'
import { CreatePaymentInternalFlow } from '../CreatePaymentFlow/CreatePaymentFlow'
import { ViewPaymentInternalFlow } from '../ViewPaymentFlow/ViewPaymentFlow'
import { HistoricalPaymentInternalFlow } from '../HistoricalPaymentFlow/HistoricalPaymentFlow'
import type { InternalAlert, PaymentsListAlertKey } from '../types'
import { InformationRequestsFlow } from '@/components/InformationRequests'
import { useFlow, type FlowContextInterface } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link PaymentFlow}.
 *
 * @public
 */
export interface PaymentFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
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
export interface PaymentFlowContextInterface extends FlowContextInterface {
  companyId: string
  currentPaymentId?: string
  alerts?: InternalAlert<PaymentsListAlertKey>[]
}

/** @internal */
export function PaymentListContextual() {
  const { companyId, onEvent, alerts } = useFlow<PaymentFlowContextInterface>()
  return (
    <PaymentsListInternal onEvent={onEvent} companyId={ensureRequired(companyId)} alerts={alerts} />
  )
}

function useLandingPrefixBreadcrumbs() {
  const { header } = useFlow<PaymentFlowContextInterface>()
  const landingBreadcrumb =
    header?.type === 'breadcrumbs' ? header.breadcrumbs?.landing?.[0] : undefined
  return landingBreadcrumb ? [landingBreadcrumb] : undefined
}

/** @internal */
export function CreatePaymentFlowContextual() {
  const { companyId, onEvent } = useFlow<PaymentFlowContextInterface>()
  const prefixBreadcrumbs = useLandingPrefixBreadcrumbs()

  return (
    <CreatePaymentInternalFlow
      companyId={ensureRequired(companyId)}
      onEvent={onEvent}
      prefixBreadcrumbs={prefixBreadcrumbs}
    />
  )
}

/** @internal */
export function ViewPaymentFlowContextual() {
  const { currentPaymentId, onEvent } = useFlow<PaymentFlowContextInterface>()
  const prefixBreadcrumbs = useLandingPrefixBreadcrumbs()

  return (
    <ViewPaymentInternalFlow
      paymentId={ensureRequired(currentPaymentId)}
      onEvent={onEvent}
      prefixBreadcrumbs={prefixBreadcrumbs}
    />
  )
}

/** @internal */
export function HistoricalPaymentFlowContextual() {
  const { companyId, onEvent } = useFlow<PaymentFlowContextInterface>()
  const prefixBreadcrumbs = useLandingPrefixBreadcrumbs()

  return (
    <HistoricalPaymentInternalFlow
      companyId={ensureRequired(companyId)}
      onEvent={onEvent}
      prefixBreadcrumbs={prefixBreadcrumbs}
    />
  )
}

/** @internal */
export function InformationRequestsContextual() {
  const { companyId, onEvent } = useFlow<PaymentFlowContextInterface>()
  return (
    <InformationRequestsFlow
      companyId={ensureRequired(companyId)}
      withAlert={false}
      onEvent={onEvent}
    />
  )
}
