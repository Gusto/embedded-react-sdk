import type { ReactNode } from 'react'
import { renderHook } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { payrollsGet } from '@gusto/embedded-api/funcs/payrollsGet'
import { bankAccountsGet } from '@gusto/embedded-api/funcs/bankAccountsGet'
import { ApiProvider } from '@/contexts/ApiProvider/ApiProvider'
import { API_BASE_URL } from '@/test/constants'
import { server } from '@/test/mocks/server'
import { getFixture } from '@/test/mocks/fixtures/getFixture'
import { selectPayrollFundingBankAccount } from '@/helpers/companyBankAccounts'

const wrapper = ({ children }: { children: ReactNode }) => (
  <ApiProvider url={API_BASE_URL}>{children}</ApiProvider>
)

it.each([
  { selected: 'funding-b', expected: 'bank-b' },
  { selected: undefined, expected: 'bank-a' },
])(
  'resolves decoded payroll selection $selected without eligible funding methods',
  async ({ selected, expected }) => {
    const fixture = await getFixture('get-v1-companies-company_id-bank_accounts')
    server.use(
      http.get(`${API_BASE_URL}/v1/companies/company-1/payrolls/payroll-1`, () =>
        HttpResponse.json(selected === undefined ? {} : { selected_funding_method_uuid: selected }),
      ),
      http.get(`${API_BASE_URL}/v1/companies/company-1/bank_accounts`, () =>
        HttpResponse.json([
          { ...fixture[0], uuid: 'bank-a', default: true, funding_method_uuid: 'funding-a' },
          { ...fixture[0], uuid: 'bank-b', default: false, funding_method_uuid: 'funding-b' },
        ]),
      ),
    )
    const { result } = renderHook(() => useGustoEmbeddedContext(), { wrapper })
    const payroll = await payrollsGet(result.current, {
      companyId: 'company-1',
      payrollId: 'payroll-1',
    })
    const accounts = await bankAccountsGet(result.current, { companyId: 'company-1' })
    if (!payroll.ok || !accounts.ok) throw new Error('Generated funding response failed decoding')
    expect(payroll.value.payrollShow).not.toHaveProperty('eligibleFundingMethods')
    expect(
      selectPayrollFundingBankAccount(
        accounts.value.companyBankAccounts,
        payroll.value.payrollShow?.selectedFundingMethodUuid,
      )?.uuid,
    ).toBe(expected)
  },
)
