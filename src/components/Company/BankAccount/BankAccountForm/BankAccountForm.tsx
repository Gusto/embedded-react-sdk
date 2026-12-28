import { useBankAccountsCreateMutation } from '@gusto/embedded-api/react-query/bankAccountsCreate'
import { FormProvider, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { zodResolver } from '@hookform/resolvers/zod'
import { Head } from './Head'
import { Form } from './Form'
import { createBankAccountFormSchema, type BankAccountFormInputs } from './bankAccountFormSchema'
import { Actions } from './Actions'
import { BankAccountFormProvider } from './context'
import { Form as HtmlForm } from '@/components/Common/Form'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { useI18n } from '@/i18n/I18n'
import { Flex } from '@/components/Common/Flex/Flex'
import { componentEvents } from '@/shared/constants'

/**
 * Props for {@link BankAccountForm}.
 *
 * @public
 */
export interface BankAccountFormProps extends BaseComponentInterface<'Company.BankAccount'> {
  /** The associated company identifier. */
  companyId: string
  /**
   * Whether the form replaces an existing account. When `true`, a Cancel button is shown that
   * raises `company/bankAccount/cancel`.
   *
   * @defaultValue `false`
   */
  isEditing?: boolean
}

/**
 * Collects the routing and account number for the company's bank account.
 *
 * @remarks
 * Creates a checking account for the company. A new account starts with micro-deposit
 * verification pending, which {@link BankAccountVerifyForm} completes.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/bankAccount/created` | The bank account was created | The created {@link APIModels.CompanyBankAccount} |
 * | `company/bankAccount/cancel` | The user cancelled while replacing an existing account. Only raised when `isEditing` is `true` | — |
 *
 * @param props - See {@link BankAccountFormProps}.
 * @returns The rendered bank account form.
 * @public
 */
export function BankAccountForm(props: BankAccountFormProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}
function Root({ companyId, className, children, isEditing = false }: BankAccountFormProps) {
  useI18n('Company.BankAccount')
  const { t } = useTranslation('Company.BankAccount')
  const { onEvent, baseSubmitHandler } = useBase()

  const { mutateAsync: createBankAccount, isPending: isPendingCreate } =
    useBankAccountsCreateMutation()

  const { control, ...methods } = useForm<BankAccountFormInputs>({
    resolver: zodResolver(createBankAccountFormSchema(t)),
    defaultValues: { accountNumber: '', routingNumber: '' },
  })

  const onSubmit = async (data: BankAccountFormInputs) => {
    await baseSubmitHandler(data, async payload => {
      const { companyBankAccount } = await createBankAccount({
        //Account type is always checking for company bank accounts
        request: { companyId, companyBankAccountRequest: { ...payload, accountType: 'Checking' } },
      })

      onEvent(componentEvents.COMPANY_BANK_ACCOUNT_CREATED, companyBankAccount)
    })
  }
  return (
    <section className={className}>
      <FormProvider {...methods} control={control}>
        <HtmlForm onSubmit={methods.handleSubmit(onSubmit)}>
          <BankAccountFormProvider value={{ isPending: isPendingCreate, isEditing, onEvent }}>
            <Flex flexDirection="column" gap={32}>
              {children ? (
                children
              ) : (
                <>
                  <Head />
                  <Form />
                  <Actions />
                </>
              )}
            </Flex>
          </BankAccountFormProvider>
        </HtmlForm>
      </FormProvider>
    </section>
  )
}
