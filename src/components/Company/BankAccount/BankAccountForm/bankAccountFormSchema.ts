import { z } from 'zod'
import type { TFunction } from 'i18next'
import { ACCOUNT_NUMBER_REGEX, ROUTING_NUMBER_REGEX } from '@/helpers/validations'

/** @internal */
export const createBankAccountFormSchema = (t: TFunction<'Company.BankAccount'>) =>
  z.object({
    routingNumber: z
      .string()
      .min(1, t('validations.routingNumber'))
      .regex(ROUTING_NUMBER_REGEX, t('validations.routingNumberInvalid')),
    accountNumber: z
      .string()
      .min(1, t('validations.accountNumber'))
      .regex(ACCOUNT_NUMBER_REGEX, t('validations.accountNumberInvalid')),
  })

/** @internal */
export type BankAccountFormInputs = z.infer<ReturnType<typeof createBankAccountFormSchema>>
