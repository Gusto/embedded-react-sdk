import { z } from 'zod'

const SUPPORTED_PAYMENT_METHODS = ['Check', 'Direct Deposit', 'Historical Payment'] as const

const EditContractorPaymentFormSchema = z.object({
  wageType: z.enum(['Hourly', 'Fixed']),
  hours: z.union([z.number().nonnegative().max(20000), z.nan()]).optional(),
  wage: z.union([z.number().nonnegative(), z.nan()]).optional(),
  bonus: z.union([z.number().nonnegative(), z.nan()]).optional(),
  reimbursement: z.union([z.number().nonnegative(), z.nan()]).optional(),
  paymentMethod: z.enum(SUPPORTED_PAYMENT_METHODS),
  hourlyRate: z.number().nonnegative().optional(),
  contractorUuid: z.string(),
  contractorPaymentMethod: z.string().optional(),
})

/** @internal */
export const createEditContractorPaymentFormSchema = () => {
  return EditContractorPaymentFormSchema.refine(
    data => {
      if (data.contractorPaymentMethod === 'Check' && data.paymentMethod === 'Direct Deposit') {
        return false
      }
      return true
    },
    {
      message: 'directDepositNotAvailable',
      path: ['paymentMethod'],
    },
  )
}

/** @internal */
export type EditContractorPaymentFormValues = z.infer<typeof EditContractorPaymentFormSchema>
