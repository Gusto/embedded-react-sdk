import { ManagementContractorList } from '../ContractorList/management/ManagementContractorList'
import { DashboardFlow } from '../Dashboard'
import { Dismissal } from '../Dismissal/Dismissal'
import { Rehire } from '../Rehire/Rehire'
import { type OnboardingFlowContextInterface } from '../OnboardingFlow/OnboardingFlowComponents'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link ContractorListFlow}.
 *
 * @public
 */
export interface ContractorListFlowProps extends Omit<BaseComponentInterface<never>, 'dictionary'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

// Extends OnboardingFlowContextInterface (rather than FlowContextInterface directly) so this
// machine's context is shape-compatible with the shared contractor-onboarding step states it
// spreads in from onboardingStateMachine.ts (see createContractorOnboardingSteps) — those
// states' reducers and Contextual components (ProfileContextual, AddressContextual, etc.) are
// typed against OnboardingFlowContextInterface.
/** @internal */
export type ContractorListFlowContextInterface = OnboardingFlowContextInterface

/** @internal */
export function ContractorListContextual() {
  const { companyId, onEvent, successMessage } = useFlow<ContractorListFlowContextInterface>()
  return (
    <ManagementContractorList
      companyId={ensureRequired(companyId)}
      onEvent={onEvent}
      successMessage={successMessage}
    />
  )
}

/** @internal */
export function DashboardFlowContextual() {
  const { contractorId, onEvent } = useFlow<ContractorListFlowContextInterface>()
  return <DashboardFlow contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}

/** @internal */
export function DismissalContextual() {
  const { contractorId, onEvent } = useFlow<ContractorListFlowContextInterface>()
  return <Dismissal contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}

/** @internal */
export function RehireContextual() {
  const { contractorId, onEvent } = useFlow<ContractorListFlowContextInterface>()
  return <Rehire contractorId={ensureRequired(contractorId)} onEvent={onEvent} />
}
