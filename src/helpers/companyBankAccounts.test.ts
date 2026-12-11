import { describe, expect, it } from 'vitest'
import { selectDefaultCompanyBankAccount } from './companyBankAccounts'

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
