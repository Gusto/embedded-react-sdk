import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useBankAccountsVerifyMutation } from '@gusto/embedded-api/react-query/bankAccountsVerify'
import { Head } from './Head'
import { BankAccountVerifyProvider } from './context'
import type { BankAccountVerifyInputs } from './Form'
import { BankAccountVerifySchema, Form } from './Form'
import { Actions } from './Actions'
import { Form as HtmlForm } from '@/components/Common/Form'
import type { BaseComponentInterface } from '@/components/Base/Base'
import { BaseComponent } from '@/components/Base/Base'
import { useBase } from '@/components/Base/useBase'
import { useI18n } from '@/i18n/I18n'
import { Flex } from '@/components/Common/Flex/Flex'
import { componentEvents } from '@/shared/constants'

/**
 * Props for {@link BankAccountVerifyForm}.
 *
 * @public
 */
export interface BankAccountVerifyFormProps extends BaseComponentInterface<'Company.BankAccount'> {
  /** The associated company identifier. */
  companyId: string
  /** Identifier of the bank account whose micro-deposits are being verified. */
  bankAccountId: string
}

/**
 * Verifies a company bank account by confirming its two micro-deposit amounts.
 *
 * @events
 * | Event | Description | Data |
 * | ----- | ----------- | ---- |
 * | `company/bankAccount/verified` | The micro-deposits were confirmed | The verified {@link APIModels.CompanyBankAccount} |
 * | `cancel` | The user left the form without verifying | — |
 *
 * @param props - See {@link BankAccountVerifyFormProps}.
 * @returns The rendered micro-deposit verification form.
 * @public
 */
export function BankAccountVerifyForm(props: BankAccountVerifyFormProps) {
  return (
    <BaseComponent {...props}>
      <Root {...props}>{props.children}</Root>
    </BaseComponent>
  )
}
function Root({ companyId, bankAccountId, className, children }: BankAccountVerifyFormProps) {
  useI18n('Company.BankAccount')
  const { onEvent, baseSubmitHandler } = useBase()
  const { mutateAsync: verifyBankAccount, isPending } = useBankAccountsVerifyMutation()

  const { control, ...methods } = useForm<BankAccountVerifyInputs>({
    resolver: zodResolver(BankAccountVerifySchema),
    defaultValues: { deposit1: 0, deposit2: 0 },
  })

  const onSubmit = async (data: BankAccountVerifyInputs) => {
    await baseSubmitHandler(data, async payload => {
      const { companyBankAccount } = await verifyBankAccount({
        request: {
          companyId,
          bankAccountUuid: bankAccountId,
          companyBankAccountVerifyRequest: payload,
        },
      })
      onEvent(componentEvents.COMPANY_BANK_ACCOUNT_VERIFIED, companyBankAccount)
    })
  }
  const handleCancel = () => {
    onEvent(componentEvents.CANCEL)
  }

  return (
    <section className={className}>
      <FormProvider {...methods} control={control}>
        <HtmlForm onSubmit={methods.handleSubmit(onSubmit)}>
          <BankAccountVerifyProvider
            value={{
              isPending,
              handleCancel,
            }}
          >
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
          </BankAccountVerifyProvider>
        </HtmlForm>
      </FormProvider>
    </section>
  )
}
