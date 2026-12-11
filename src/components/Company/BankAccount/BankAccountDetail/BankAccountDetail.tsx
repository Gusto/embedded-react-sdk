import { useBankAccountsGetSuspense } from '@gusto/embedded-api/react-query/bankAccountsGet'
import { Head } from './Head'
import { AccountView } from './AccountView'
import { BankAccountProvider } from './context'
import { Actions } from './Actions'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { useI18n } from '@/i18n/I18n'
import { Flex } from '@/components/Common/Flex/Flex'
import { componentEvents } from '@/shared/constants'
import { ensureRequired } from '@/helpers/ensureRequired'

/**
 * Props for {@link BankAccountDetail}.
 *
 * @alpha
 */
export interface BankAccountDetailProps extends BaseComponentInterface<'Company.BankAccount'> {
  /** The associated company identifier. */
  companyId: string
  /** Whether to show a success banner confirming the account's micro-deposits were verified. */
  showVerifiedMessage?: boolean
  /**
   * Controls visibility of the Continue button below the account details.
   *
   * When `false`, hides the Continue button and leaves only the change action. Use this when the
   * view is a resting screen with nothing to continue to, rather than one step in a setup flow.
   *
   * @defaultValue `true`
   */
  showContinueButton?: boolean
}

/**
 * The company's default bank account and its verification status.
 *
 * @remarks
 * Shows the account name, masked account number, routing number and account type, a prompt to
 * verify the account's micro-deposits while verification is pending, and a Change action. Gusto
 * supports a single default company bank account, so this is one account rather than a list. It
 * throws when the company has no account on file, so render {@link BankAccountForm} first in that
 * case.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/bankAccount/verify` | The user chose to verify the account's micro-deposits | The {@link APIModels.CompanyBankAccount} being verified |
 * | `company/bankAccount/change` | The user chose to change the bank account | — |
 * | `company/bankAccount/done` | The user chose to proceed to the next step. Not raised when `showContinueButton` is `false` | — |
 *
 * @param props - See {@link BankAccountDetailProps}.
 * @returns The rendered bank account details.
 * @alpha
 */
export function BankAccountDetail(props: BankAccountDetailProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}
function Root({
  className,
  children,
  companyId,
  showVerifiedMessage = false,
  showContinueButton = true,
}: BankAccountDetailProps) {
  useI18n('Company.BankAccount')
  const { onEvent } = useBase()
  const { data } = useBankAccountsGetSuspense({ companyId })
  const companyBankAccountList = ensureRequired(data.companyBankAccounts)
  //Currently, we only support a single default bank account per company.
  const bankAccount = companyBankAccountList[0] ?? null
  if (!bankAccount) {
    throw new Error('No bank account found for the company.')
  }
  const handleVerification = () => {
    onEvent(componentEvents.COMPANY_BANK_ACCOUNT_VERIFY, bankAccount)
  }
  const handleContinue = () => {
    onEvent(componentEvents.COMPANY_BANK_ACCOUNT_DONE)
  }
  const handleChange = () => {
    onEvent(componentEvents.COMPANY_BANK_ACCOUNT_CHANGE)
  }

  return (
    <section className={className}>
      <BankAccountProvider
        value={{
          bankAccount,
          showVerifiedMessage,
          handleVerification,
          handleContinue,
          handleChange,
          showContinueButton,
        }}
      >
        <Flex flexDirection="column" gap={32}>
          {children ? (
            children
          ) : (
            <>
              <Head />
              <AccountView />
              <Actions />
            </>
          )}
        </Flex>
      </BankAccountProvider>
    </section>
  )
}
