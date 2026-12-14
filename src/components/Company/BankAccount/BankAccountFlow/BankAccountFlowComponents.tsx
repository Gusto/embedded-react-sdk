import { BankAccountDetail } from '../BankAccountDetail'
import type { BankAccountContextInterface } from '../shared/bankAccountComponents'
import { useFlow } from '@/components/Flow/useFlow'
import type { BaseComponentInterface } from '@/components/Base'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link BankAccountFlow}.
 *
 * @alpha
 */
export interface BankAccountFlowProps extends Pick<
  BaseComponentInterface<'Company.BankAccount'>,
  'onEvent' | 'dictionary' | 'LoaderComponent' | 'FallbackComponent'
> {
  /** Identifier of the company whose bank account is managed. */
  companyId: string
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
