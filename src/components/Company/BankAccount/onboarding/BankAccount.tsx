import { createMachine } from 'robot3'
import { useMemo } from 'react'
import { useBankAccountsGetSuspense } from '@gusto/embedded-api/react-query/bankAccountsGet'
import {
  BankAccountFormContextual,
  type BankAccountContextInterface,
} from '../shared/bankAccountComponents'
import { createBankAccountMachine } from '../shared/bankAccountMachine'
import { BankAccountListContextual } from './BankAccountListContextual'
import { selectDefaultCompanyBankAccount } from '@/helpers/companyBankAccounts'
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
  const bankAccount = selectDefaultCompanyBankAccount(data.companyBankAccounts) ?? null

  const manageBankAccount = useMemo(
    () =>
      createMachine(
        bankAccount ? 'viewBankAccount' : 'addBankAccount',
        createBankAccountMachine(BankAccountListContextual),
        (initialContext: BankAccountContextInterface) => ({
          ...initialContext,
          component: bankAccount ? BankAccountListContextual : BankAccountFormContextual,
          companyId,
          bankAccount,
          showVerifiedMessage: false,
        }),
      ),
    [companyId, bankAccount],
  )
  return <Flow machine={manageBankAccount} onEvent={onEvent} />
}

/**
 * Manages a company's bank account — adding, viewing, and verifying it.
 *
 * @remarks
 * Displays the default bank account, falling back to the first account when no default is
 * marked. When no bank account exists,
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
