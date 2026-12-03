import { BankAccountDetail } from '../BankAccountDetail/BankAccountDetail'
import type { BankAccountContextInterface } from '../shared/bankAccountComponents'
import { useFlow } from '@/components/Flow/useFlow'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * The onboarding bank account view.
 *
 * @remarks
 * Renders `BankAccountDetail` with its default children, which include the Continue button that
 * advances the onboarding flow. The management list variant omits that button.
 *
 * @internal
 */
export function BankAccountDetailContextual() {
  const { companyId, showVerifiedMessage, onEvent } = useFlow<BankAccountContextInterface>()
  return (
    <BankAccountDetail
      onEvent={onEvent}
      companyId={ensureRequired(companyId)}
      showVerifiedMessage={showVerifiedMessage}
    />
  )
}
