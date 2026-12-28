import { ensureRequired } from '@/helpers/ensureRequired'
import type { FlowContextInterface } from '@/components/Flow/useFlow'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { Landing as LandingComponent } from '@/components/Contractor/Landing'
import { ContractorProfile as ProfileComponent } from '@/components/Contractor/Profile/onboarding/ContractorProfile'
import { Address as AddressComponent } from '@/components/Contractor/Address/onboarding/Address'
import { PaymentMethod as PaymentMethodComponent } from '@/components/Contractor/PaymentMethod/onboarding/PaymentMethod'
import { DocumentSigner as DocumentSignerComponent } from '@/components/Contractor/Documents/onboarding/DocumentSigner'
import { OnboardingSummary as OnboardingSummaryComponent } from '@/components/Contractor/OnboardingSummary'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link SelfOnboardingFlow}.
 *
 * @public
 */
export interface SelfOnboardingFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** The associated company identifier. */
  companyId: string
  /** The associated contractor identifier. */
  contractorId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/** @internal */
export interface SelfOnboardingContextInterface extends FlowContextInterface {
  companyId: string
  contractorId: string
}

/** @internal */
export function Landing() {
  const { contractorId, onEvent } = useFlow<SelfOnboardingContextInterface>()
  return <LandingComponent contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}

/** @internal */
export function Profile() {
  const { companyId, contractorId, onEvent } = useFlow<SelfOnboardingContextInterface>()
  return (
    <ProfileComponent
      companyId={ensureRequired(companyId)}
      contractorId={ensureRequired(contractorId)}
      onEvent={onEvent}
      isAdmin={false}
    />
  )
}

/** @internal */
export function Address() {
  const { contractorId, onEvent } = useFlow<SelfOnboardingContextInterface>()
  return <AddressComponent contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}

/** @internal */
export function PaymentMethod() {
  const { contractorId, onEvent } = useFlow<SelfOnboardingContextInterface>()
  return <PaymentMethodComponent contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}

/** @internal */
export function DocumentSigner() {
  const { contractorId, onEvent } = useFlow<SelfOnboardingContextInterface>()
  return <DocumentSignerComponent contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}

/** @internal */
export function OnboardingSummary() {
  const { contractorId, onEvent } = useFlow<SelfOnboardingContextInterface>()
  return (
    <OnboardingSummaryComponent contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
  )
}
