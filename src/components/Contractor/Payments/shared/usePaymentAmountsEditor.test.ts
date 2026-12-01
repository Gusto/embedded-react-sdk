import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Contractor } from '@gusto/embedded-api/models/components/contractor'
import { usePaymentAmountsEditor } from './usePaymentAmountsEditor'
import type { EditContractorPaymentFormValues } from './SetPaymentAmounts/EditContractorPaymentFormSchema'

const contractor: Contractor = {
  uuid: 'contractor-1',
  isActive: true,
  type: 'Individual',
  firstName: 'Ada',
  lastName: 'Lovelace',
  wageType: 'Fixed',
  paymentMethod: 'Direct Deposit',
}

describe('usePaymentAmountsEditor', () => {
  it('rejects a submitted payment method outside allowedPaymentMethods', () => {
    const onEditSave = vi.fn()
    const { result } = renderHook(() =>
      usePaymentAmountsEditor({
        contractors: [contractor],
        allowedPaymentMethods: ['Check', 'Direct Deposit'],
        onEditSave,
      }),
    )

    act(() => {
      result.current.editModal.submit({
        wageType: 'Fixed',
        wage: 100,
        paymentMethod: 'Historical Payment',
        contractorUuid: 'contractor-1',
      } as EditContractorPaymentFormValues)
    })

    expect(result.current.editModal.formMethods.getFieldState('paymentMethod').error?.message).toBe(
      'unsupportedPaymentMethod',
    )
    expect(onEditSave).not.toHaveBeenCalled()
    expect(
      result.current.virtualContractorPayments.find(p => p.contractorUuid === 'contractor-1'),
    ).toMatchObject({ wage: '0', isTouched: false })
  })

  it('accepts a submitted payment method within allowedPaymentMethods', () => {
    const onEditSave = vi.fn()
    const { result } = renderHook(() =>
      usePaymentAmountsEditor({
        contractors: [contractor],
        allowedPaymentMethods: ['Check', 'Direct Deposit'],
        onEditSave,
      }),
    )

    act(() => {
      result.current.editModal.submit({
        wageType: 'Fixed',
        wage: 100,
        paymentMethod: 'Direct Deposit',
        contractorUuid: 'contractor-1',
      } as EditContractorPaymentFormValues)
    })

    expect(
      result.current.editModal.formMethods.getFieldState('paymentMethod').error,
    ).toBeUndefined()
    expect(onEditSave).toHaveBeenCalledTimes(1)
    expect(
      result.current.virtualContractorPayments.find(p => p.contractorUuid === 'contractor-1'),
    ).toMatchObject({ wage: '100', isTouched: true })
  })

  it('stores cleared (NaN) amounts as 0 and still counts the row as paid when another amount is set', () => {
    const onEditSave = vi.fn()
    const { result } = renderHook(() =>
      usePaymentAmountsEditor({
        contractors: [contractor],
        allowedPaymentMethods: ['Check', 'Direct Deposit'],
        onEditSave,
      }),
    )

    act(() => {
      result.current.editModal.submit({
        wageType: 'Hourly',
        hours: NaN,
        wage: NaN,
        bonus: 25,
        reimbursement: NaN,
        paymentMethod: 'Check',
        contractorUuid: 'contractor-1',
      })
    })

    expect(
      result.current.virtualContractorPayments.find(p => p.contractorUuid === 'contractor-1'),
    ).toMatchObject({ hours: '0', wage: '0', bonus: '25', reimbursement: '0', isTouched: true })
    expect(onEditSave).toHaveBeenCalledWith(
      expect.objectContaining({ hours: 0, wage: 0, bonus: 25, reimbursement: 0 }),
    )
  })

  it('defaults an unallowed on-file payment method to the first allowed method', () => {
    const { result } = renderHook(() =>
      usePaymentAmountsEditor({
        contractors: [contractor],
        allowedPaymentMethods: ['Historical Payment'],
      }),
    )

    expect(
      result.current.virtualContractorPayments.find(p => p.contractorUuid === 'contractor-1'),
    ).toMatchObject({ paymentMethod: 'Historical Payment' })
  })
})
