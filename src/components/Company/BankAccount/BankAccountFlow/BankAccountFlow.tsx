import { createMachine } from 'robot3'
import { useState } from 'react'
import { useBankAccountsGetSuspense } from '@gusto/embedded-api/react-query/bankAccountsGet'
import type { CompanyBankAccount } from '@gusto/embedded-api/models/components/companybankaccount'
import {
  BankAccountFormContextual,
  type BankAccountContextInterface,
} from '../shared/bankAccountComponents'
import { createBankAccountMachine } from '../shared/bankAccountMachine'
import {
  BankAccountFlowDetailContextual,
  type BankAccountFlowProps,
} from './BankAccountFlowComponents'
import { translateEvents } from '@/components/Company/shared/translateEvents'
import { Flow } from '@/components/Flow/Flow'
import { BaseComponent } from '@/components/Base'
import { useUnstableFeature } from '@/contexts/UnstableFeaturesProvider/useUnstableFeature'
import { useFlowDictionary } from '@/i18n/useFlowDictionary'
import { componentEvents } from '@/shared/constants'

/**
 * Hub for viewing, changing and verifying a company's bank account.
 *
 * @remarks
 * Requires the `companySettingsDashboard` flag in {@link UnstableFeatures}. Starts on the bank
 * account details when the company has an account on file and on the add-account form when it
 * does not. Changing the account opens the form, and verifying its micro-deposits opens the
 * verification form. Both return to the details.
 *
 * Adding an account and verifying its micro-deposits are separate steps of one visit, so neither
 * leaves the flow. The details have no Continue button, so the surface hosting the flow supplies
 * the way out. `CompanyManagement.DashboardFlow` does this with its "Back to company settings"
 * header.
 *
 * Pair it with {@link BankAccountCard}, which raises
 * `company/management/bankAccount/editRequested` to ask for it.
 *
 * Events emitted by the blocks bubble up through the single `onEvent` handler.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/bankAccount/change` | Change was used on the details; the account form opens | — |
 * | `company/bankAccount/created` | An account was created; the details return | The created {@link APIModels.CompanyBankAccount} |
 * | `company/bankAccount/cancel` | The account form was cancelled while replacing an account; the details return | — |
 * | `company/bankAccount/verify` | Verify was used on the details; the verification form opens | The {@link APIModels.CompanyBankAccount} being verified |
 * | `company/bankAccount/verified` | The micro-deposits were confirmed; the details return | The verified {@link APIModels.CompanyBankAccount} |
 * | `company/management/bankAccount/updated` | An account was created or verified, raised alongside the two events above | The same response |
 * | `cancel` | The verification form was cancelled; the details return | — |
 *
 * @components
 * - {@link BankAccountDetail}
 * - {@link BankAccountForm}
 * - {@link BankAccountVerifyForm}
 *
 * @param props - See {@link BankAccountFlowProps}.
 * @returns The bank account hub.
 * @alpha
 *
 * @example
 * ```tsx title="App.tsx"
 * import { CompanyManagement, GustoProvider } from '@gusto/embedded-react-sdk'
 *
 * function MyApp() {
 *   return (
 *     <GustoProvider
 *       config={{ baseUrl: '/api/gusto/' }}
 *       unstableFeatures={{ companySettingsDashboard: true }}
 *     >
 *       <CompanyManagement.BankAccountFlow
 *         companyId="a007e1ab-3595-43c2-ab4b-af7a5af2e365"
 *         onEvent={() => {}}
 *       />
 *     </GustoProvider>
 *   )
 * }
 * ```
 */
export const BankAccountFlow = ({ dictionary, ...props }: BankAccountFlowProps) => {
  useUnstableFeature('companySettingsDashboard', { throwIfDisabled: true })
  useFlowDictionary(dictionary)

  return (
    <BaseComponent {...props}>
      <BankAccountFlowRoot {...props} />
    </BaseComponent>
  )
}

function BankAccountFlowRoot({ companyId, onEvent }: Omit<BankAccountFlowProps, 'dictionary'>) {
  const { data } = useBankAccountsGetSuspense({ companyId })
  // Gusto supports a single default company bank account, so this is one account rather than a
  // list.
  const bankAccount = data.companyBankAccounts?.[0] ?? null

  // Remount and reset all state if companyId ever changes.
  return (
    <BankAccountFlowMachine
      key={companyId}
      companyId={companyId}
      initialBankAccount={bankAccount}
      onEvent={onEvent}
    />
  )
}

interface BankAccountFlowMachineProps {
  companyId: string
  initialBankAccount: CompanyBankAccount | null
  onEvent: BankAccountFlowProps['onEvent']
}

function BankAccountFlowMachine({
  companyId,
  initialBankAccount,
  onEvent,
}: BankAccountFlowMachineProps) {
  // Built once via a lazy useState initializer, from the account on file at mount. Creating or
  // verifying an account refetches it, and a machine rebuilt on that change would restart from the
  // initial state and drop the "verified" confirmation that follows a verification.
  const [bankAccountFlow] = useState(() =>
    createMachine(
      initialBankAccount ? 'viewBankAccount' : 'addBankAccount',
      createBankAccountMachine(BankAccountFlowDetailContextual),
      (initialContext: BankAccountContextInterface) => ({
        ...initialContext,
        component: initialBankAccount ? BankAccountFlowDetailContextual : BankAccountFormContextual,
        companyId,
        bankAccount: initialBankAccount,
        showVerifiedMessage: false,
      }),
    ),
  )

  return (
    <Flow
      machine={bankAccountFlow}
      onEvent={translateEvents(onEvent, {
        [componentEvents.COMPANY_BANK_ACCOUNT_CREATED]:
          componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
        [componentEvents.COMPANY_BANK_ACCOUNT_VERIFIED]:
          componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
      })}
    />
  )
}
