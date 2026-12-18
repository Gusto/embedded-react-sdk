import { BankAccountDetail } from '../BankAccountDetail'
import type { BankAccountContextInterface } from '../shared/bankAccountComponents'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'
import type { GlobalResourceDictionary } from '@/types/Helpers'

/**
 * Props for {@link BankAccountFlow}.
 *
 * @public
 */
export interface BankAccountFlowProps extends Pick<
  BaseComponentInterface<'Company.BankAccount'>,
  'onEvent' | 'LoaderComponent' | 'FallbackComponent'
> {
  /** Identifier of the company whose bank account is managed. */
  companyId: string
  /**
   * Overrides for the text in this flow, keyed by language and then namespace. Takes the same
   * shape as the `GustoProvider` `dictionary`, so it can reach any screen the flow renders. Every
   * language key is optional; a language left out keeps the SDK's default text.
   */
  dictionary?: Partial<GlobalResourceDictionary>
}

/**
 * The bank account details as a resting screen.
 *
 * @remarks
 * Drops the Continue button the onboarding view carries: a management surface has no next step
 * to continue to, so the surface hosting the flow supplies the way out. Verification and Change
 * are unaffected.
 *
 * @internal
 */
export function BankAccountFlowDetailContextual() {
  const { companyId, showVerifiedMessage, onEvent } = useFlow<BankAccountContextInterface>()
  return (
    <BankAccountDetail
      onEvent={onEvent}
      companyId={ensureRequired(companyId)}
      showVerifiedMessage={showVerifiedMessage}
      showContinueButton={false}
    />
  )
}
