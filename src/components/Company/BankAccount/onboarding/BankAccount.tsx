import { createMachine } from 'robot3'
import { useState } from 'react'
import { useBankAccountsGetSuspense } from '@gusto/embedded-api/react-query/bankAccountsGet'
import type { CompanyBankAccount } from '@gusto/embedded-api/models/components/companybankaccount'
import {
  BankAccountFormContextual,
  type BankAccountContextInterface,
} from '../shared/bankAccountComponents'
import { createBankAccountMachine } from '../shared/bankAccountMachine'
import { BankAccountDetailContextual } from './BankAccountDetailContextual'
import { Flow } from '@/components/Flow/Flow'
import { BaseComponent, type BaseComponentInterface } from '@/components/Base'
import { useComponentDictionary } from '@/i18n/I18n'

/**
 * Props for the {@link BankAccount} component.
 *
 * @public
 */
export interface BankAccountProps extends BaseComponentInterface<'Company.BankAccount'> {
  /** Identifier of the company whose bank account is being managed. */
  companyId: string
}

function BankAccountFlow({ companyId, onEvent, dictionary }: BankAccountProps) {
  useComponentDictionary('Company.BankAccount', dictionary)
  const { data } = useBankAccountsGetSuspense({ companyId })
  const companyBankAccountList = data.companyBankAccounts ?? []
  //Currently, we only support a single default bank account per company.
  const bankAccount = companyBankAccountList[0] ?? null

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

interface BankAccountFlowMachineProps extends Pick<BankAccountProps, 'companyId' | 'onEvent'> {
  initialBankAccount: CompanyBankAccount | null
}

function BankAccountFlowMachine({
  companyId,
  initialBankAccount,
  onEvent,
}: BankAccountFlowMachineProps) {
  // Built once via a lazy useState initializer, from the account on file at mount. Creating or
  // verifying an account refetches it, and a machine rebuilt on that change would restart from the
  // initial state and drop the "verified" confirmation that follows a verification.
  const [manageBankAccount] = useState(() =>
    createMachine(
      initialBankAccount ? 'viewBankAccount' : 'addBankAccount',
      createBankAccountMachine(BankAccountDetailContextual),
      (initialContext: BankAccountContextInterface) => ({
        ...initialContext,
        component: initialBankAccount ? BankAccountDetailContextual : BankAccountFormContextual,
        companyId,
        bankAccount: initialBankAccount,
        showVerifiedMessage: false,
      }),
    ),
  )
  return <Flow machine={manageBankAccount} onEvent={onEvent} />
}

/**
 * Manages a company's bank account — adding, viewing, and verifying it.
 *
 * @remarks
 * Currently supports a single default bank account per company. When no bank account exists,
 * the component renders the add-account form; once one is on file it renders the list view
 * with controls to change or verify the account via micro-deposits.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/bankAccount/change` | Fired when the user chooses to change an existing bank account | — |
 * | `company/bankAccount/created` | Fired when a new bank account is created | The created {@link APIModels.CompanyBankAccount} |
 * | `company/bankAccount/verify` | Fired when the user chooses to verify the bank account after micro-deposits are made | — |
 * | `company/bankAccount/verified` | Fired when the bank account has been successfully verified | The verified {@link APIModels.CompanyBankAccount} |
 * | `company/bankAccount/done` | Fired when the user chooses to proceed to the next step | — |
 *
 * @param props - Component props including the target `companyId`.
 * @returns The bank account management surface for the given company.
 * @public
 */
export function BankAccount(props: BankAccountProps) {
  return (
    <BaseComponent {...props}>
      <BankAccountFlow {...props} />
    </BaseComponent>
  )
}
