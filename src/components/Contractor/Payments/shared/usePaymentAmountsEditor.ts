import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type {
  PostV1CompaniesCompanyIdContractorPaymentGroupsContractorPayments as ContractorPayments,
  PostV1CompaniesCompanyIdContractorPaymentGroupsPaymentMethod as ContractorPaymentMethod,
} from '@gusto/embedded-api/models/operations/postv1companiescompanyidcontractorpaymentgroups'
import type { Contractor } from '@gusto/embedded-api/models/components/contractor'
import {
  createEditContractorPaymentFormSchema,
  type EditContractorPaymentFormValues,
} from './SetPaymentAmounts/EditContractorPaymentFormSchema'

const amountOrZero = (amount: number | undefined) =>
  amount === undefined || Number.isNaN(amount) ? 0 : amount

/** @internal */
export type VirtualContractorPayment = ContractorPayments & { isTouched: boolean }

/** @internal */
export interface UsePaymentAmountsEditorParams {
  contractors: Contractor[]
  allowedPaymentMethods: ContractorPaymentMethod[]
  /**
   * Payments to seed state with instead of the zeroed default, keyed by `contractorUuid`.
   * Contractors without a matching entry still get the zeroed default. Pass the previous
   * `virtualContractorPayments` here to survive this hook's owner unmounting and remounting
   * (e.g. a "Back" button that swaps the amounts screen out for another screen and back).
   */
  preservedContractorPayments?: VirtualContractorPayment[]
  onEditOpen?: () => void
  onEditSave?: (data: EditContractorPaymentFormValues) => void
}

/** @internal */
export interface UsePaymentAmountsEditorReturn {
  virtualContractorPayments: VirtualContractorPayment[]
  totals: { wage: number; bonus: number; reimbursement: number; total: number }
  editModal: {
    isOpen: boolean
    formMethods: ReturnType<typeof useForm<EditContractorPaymentFormValues>>
    open: (contractorUuid: string) => void
    close: () => void
    submit: (data: EditContractorPaymentFormValues) => void
  }
}

function sanitizePaymentMethod(
  rawPaymentMethod: string | undefined,
  allowedPaymentMethods: ContractorPaymentMethod[],
): ContractorPaymentMethod {
  return allowedPaymentMethods.includes(rawPaymentMethod as ContractorPaymentMethod)
    ? (rawPaymentMethod as ContractorPaymentMethod)
    : (allowedPaymentMethods[0] ?? 'Check')
}

/** @internal */
export function usePaymentAmountsEditor({
  contractors,
  allowedPaymentMethods,
  preservedContractorPayments,
  onEditOpen,
  onEditSave,
}: UsePaymentAmountsEditorParams): UsePaymentAmountsEditorReturn {
  const [isModalOpen, setIsModalOpen] = useState(false)

  const [virtualContractorPayments, setVirtualContractorPayments] = useState<
    VirtualContractorPayment[]
  >(() =>
    contractors.map(contractor => {
      const preserved = preservedContractorPayments?.find(
        payment => payment.contractorUuid === contractor.uuid,
      )
      if (preserved) return preserved

      return {
        contractorUuid: contractor.uuid,
        paymentMethod: sanitizePaymentMethod(
          contractor.paymentMethod ?? 'Direct Deposit',
          allowedPaymentMethods,
        ),
        wage: '0',
        hours: '0',
        bonus: '0',
        reimbursement: '0',
        isTouched: false,
      }
    }),
  )

  const totals = useMemo(
    () =>
      virtualContractorPayments.reduce(
        (acc, payment) => {
          const contractor = contractors.find(c => c.uuid === payment.contractorUuid)
          const isHourly = contractor?.wageType === 'Hourly'
          const hours = Number(payment.hours || '0')
          const wage = Number(payment.wage || '0')
          const bonus = Number(payment.bonus || '0')
          const reimbursement = Number(payment.reimbursement || '0')
          const hourlyAmount = isHourly ? hours * Number(contractor.hourlyRate || '0') : 0
          const fixedWage = isHourly ? 0 : wage

          return {
            wage: acc.wage + fixedWage,
            bonus: acc.bonus + bonus,
            reimbursement: acc.reimbursement + reimbursement,
            total: acc.total + hourlyAmount + fixedWage + bonus + reimbursement,
          }
        },
        { wage: 0, bonus: 0, reimbursement: 0, total: 0 },
      ),
    [virtualContractorPayments, contractors],
  )

  const formMethods = useForm<EditContractorPaymentFormValues>({
    resolver: zodResolver(createEditContractorPaymentFormSchema()),
    defaultValues: {
      wageType: 'Hourly',
      hours: 0,
      wage: 0,
      bonus: 0,
      reimbursement: 0,
      paymentMethod: 'Direct Deposit',
      hourlyRate: 0,
      contractorUuid: '',
      contractorPaymentMethod: undefined,
    },
  })

  const close = () => {
    setIsModalOpen(false)
  }

  const open = (contractorUuid: string) => {
    const contractor = contractors.find(c => c.uuid === contractorUuid)
    const contractorPayment = virtualContractorPayments.find(
      p => p.contractorUuid === contractorUuid,
    )

    const sanitizedPaymentMethod = sanitizePaymentMethod(
      contractorPayment?.paymentMethod || 'Direct Deposit',
      allowedPaymentMethods,
    )

    formMethods.reset(
      {
        wageType: contractor?.wageType || 'Hourly',
        hours: Number(contractorPayment?.hours || '0'),
        wage: Number(contractorPayment?.wage || '0'),
        bonus: Number(contractorPayment?.bonus || '0'),
        reimbursement: Number(contractorPayment?.reimbursement || '0'),
        paymentMethod: sanitizedPaymentMethod,
        hourlyRate: Number(contractor?.hourlyRate || '0'),
        contractorUuid: contractorUuid,
        contractorPaymentMethod: contractor?.paymentMethod ?? undefined,
      },
      { keepDirty: false, keepValues: false },
    )
    setIsModalOpen(true)
    onEditOpen?.()
  }

  const submit = (data: EditContractorPaymentFormValues) => {
    if (!allowedPaymentMethods.includes(data.paymentMethod)) {
      formMethods.setError('paymentMethod', {
        type: 'manual',
        message: 'unsupportedPaymentMethod',
      })
      return
    }

    const wage = amountOrZero(data.wage)
    const hours = amountOrZero(data.hours)
    const bonus = amountOrZero(data.bonus)
    const reimbursement = amountOrZero(data.reimbursement)
    const hasAnyPayment = wage > 0 || hours > 0 || bonus > 0 || reimbursement > 0

    setVirtualContractorPayments(prev =>
      prev.map(payment =>
        payment.contractorUuid === data.contractorUuid
          ? {
              contractorUuid: payment.contractorUuid,
              wage: String(wage),
              hours: String(hours),
              bonus: String(bonus),
              reimbursement: String(reimbursement),
              paymentMethod: data.paymentMethod,
              isTouched: hasAnyPayment,
            }
          : payment,
      ),
    )

    setIsModalOpen(false)
    onEditSave?.({ ...data, wage, hours, bonus, reimbursement })
  }

  return {
    virtualContractorPayments,
    totals,
    editModal: {
      isOpen: isModalOpen,
      formMethods,
      open,
      close,
      submit,
    },
  }
}
