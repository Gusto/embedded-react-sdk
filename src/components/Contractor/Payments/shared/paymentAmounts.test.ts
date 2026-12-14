import { describe, expect, it } from 'vitest'
import {
  getContractorPaymentWageAmount,
  getContractorPaymentTotalAmount,
  getPendingContractorPaymentTotalAmount,
} from './paymentAmounts'

describe('getContractorPaymentWageAmount', () => {
  it('computes hours x hourlyRate for Hourly payments', () => {
    expect(
      getContractorPaymentWageAmount({ wageType: 'Hourly', hours: '10', hourlyRate: '18' }),
    ).toBe(180)
  })

  it('uses the raw wage field for Fixed payments', () => {
    expect(getContractorPaymentWageAmount({ wageType: 'Fixed', wage: '500' })).toBe(500)
  })

  it('defaults missing fields to zero', () => {
    expect(getContractorPaymentWageAmount({ wageType: 'Hourly' })).toBe(0)
    expect(getContractorPaymentWageAmount({ wageType: 'Fixed' })).toBe(0)
  })
})

describe('getContractorPaymentTotalAmount', () => {
  it('adds reimbursement to wageTotal', () => {
    expect(getContractorPaymentTotalAmount({ wageTotal: '230', reimbursement: '30' })).toBe(260)
  })

  it('defaults missing wageTotal and reimbursement to zero', () => {
    expect(getContractorPaymentTotalAmount({})).toBe(0)
    expect(getContractorPaymentTotalAmount({ wageTotal: '230' })).toBe(230)
    expect(getContractorPaymentTotalAmount({ reimbursement: '30' })).toBe(30)
  })
})

describe('getPendingContractorPaymentTotalAmount', () => {
  it('derives Hourly wage from hours and the contractor hourly rate, plus bonus and reimbursement', () => {
    expect(
      getPendingContractorPaymentTotalAmount(
        { hours: '10', bonus: '20', reimbursement: '30' },
        { wageType: 'Hourly', hourlyRate: '18' },
      ),
    ).toBe(230)
  })

  it('uses the raw wage for Fixed contractors', () => {
    expect(
      getPendingContractorPaymentTotalAmount(
        { wage: '500', bonus: '20', reimbursement: '30' },
        { wageType: 'Fixed' },
      ),
    ).toBe(550)
  })

  it('defaults missing fields to zero', () => {
    expect(getPendingContractorPaymentTotalAmount({})).toBe(0)
  })
})
