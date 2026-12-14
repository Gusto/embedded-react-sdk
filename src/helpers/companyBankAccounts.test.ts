import { describe, expect, it } from 'vitest'
import { PayrollShow$inboundSchema } from '@gusto/embedded-api/models/components/unprocessedpayroll'
import {
  selectDefaultCompanyBankAccount,
  selectPayrollFundingBankAccount,
} from './companyBankAccounts'

describe('selectDefaultCompanyBankAccount', () => {
  it('selects the marked account when it is second', () => {
    const accounts = [
      { uuid: 'other', default: false },
      { uuid: 'default', default: true },
    ]
    expect(selectDefaultCompanyBankAccount(accounts)).toBe(accounts[1])
  })

  it('preserves the first-account fallback for older response shapes', () => {
    const accounts = [{ uuid: 'first' }, { uuid: 'second' }]
    expect(selectDefaultCompanyBankAccount(accounts)).toBe(accounts[0])
  })

  it('handles empty and absent account responses', () => {
    expect(selectDefaultCompanyBankAccount([])).toBeUndefined()
    expect(selectDefaultCompanyBankAccount(undefined)).toBeUndefined()
  })
})

describe('selectPayrollFundingBankAccount', () => {
  const accounts = [
    { uuid: 'bank-a', fundingMethodUuid: 'funding-a', default: true },
    { uuid: 'bank-b', fundingMethodUuid: 'funding-b', default: false },
  ]

  it('uses the decoded funding identity even when another account is default and eligible methods are absent', () => {
    const payroll = PayrollShow$inboundSchema.parse({ selected_funding_method_uuid: 'funding-b' })
    expect(selectPayrollFundingBankAccount(accounts, payroll.selectedFundingMethodUuid)).toBe(
      accounts[1],
    )
    expect(payroll).not.toHaveProperty('eligibleFundingMethods')
  })

  it.each([undefined, null])('falls back to default then first when selection is %s', selected => {
    expect(selectPayrollFundingBankAccount([...accounts].reverse(), selected)).toBe(accounts[0])
    const olderAccounts = [{ uuid: 'first' }, { uuid: 'second' }]
    expect(selectPayrollFundingBankAccount(olderAccounts, selected)).toBe(olderAccounts[0])
  })

  it('returns no account for an unmatched explicit ID or absent account data', () => {
    expect(selectPayrollFundingBankAccount(accounts, 'missing-funding')).toBeUndefined()
    expect(selectPayrollFundingBankAccount([], 'funding-b')).toBeUndefined()
    expect(selectPayrollFundingBankAccount(undefined, 'funding-b')).toBeUndefined()
  })
})
