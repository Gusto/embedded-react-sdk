import type { ReactNode } from 'react'
import { renderHook } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { payrollsGet } from '@gusto/embedded-api/funcs/payrollsGet'
import { payrollsPrepare } from '@gusto/embedded-api/funcs/payrollsPrepare'
import { payrollsUpdate } from '@gusto/embedded-api/funcs/payrollsUpdate'
import { ApiProvider } from '@/contexts/ApiProvider/ApiProvider'
import { API_BASE_URL } from '@/test/constants'
import { server } from '@/test/mocks/server'

const wrapper = ({ children }: { children: ReactNode }) => (
  <ApiProvider url={API_BASE_URL}>{children}</ApiProvider>
)

it('decodes decimal money and operation-specific deductions at prepare, show and update boundaries', async () => {
  const employeeCompensations = [
    {
      employee_uuid: 'employee-1',
      gross_pay: '44.00',
      hourly_compensations: [{ name: 'Regular Hours', hours: '2.00', amount: '44.00' }],
      deductions: [{ name: 'Fixed deduction', amount: '2.50' }],
    },
  ]
  const body = { employee_compensations: employeeCompensations }
  const payrollUrl = `${API_BASE_URL}/v1/companies/company-1/payrolls/payroll-1`
  server.use(
    http.put(`${payrollUrl}/prepare`, () => HttpResponse.json(body)),
    http.put(payrollUrl, () => HttpResponse.json(body)),
    http.get(payrollUrl, () =>
      HttpResponse.json({
        ...body,
        payroll_taxes: [{ name: 'Tax', employer: false, amount: '30.00' }],
      }),
    ),
  )
  const { result } = renderHook(() => useGustoEmbeddedContext(), { wrapper })
  const request = { companyId: 'company-1', payrollId: 'payroll-1' }

  const prepared = await payrollsPrepare(result.current, request)
  const updated = await payrollsUpdate(result.current, {
    ...request,
    payrollUpdate: { employeeCompensations: [] },
  })
  const shown = await payrollsGet(result.current, {
    ...request,
    include: ['deductions', 'payroll_taxes'],
  })

  for (const response of [prepared, updated]) {
    expect(response).toMatchObject({
      ok: true,
      value: {
        payrollPrepared: {
          employeeCompensations: [
            {
              grossPay: '44.00',
              hourlyCompensations: [{ amount: '44.00' }],
              deductions: [{ amount: 2.5 }],
            },
          ],
        },
      },
    })
  }
  expect(shown).toMatchObject({
    ok: true,
    value: {
      payrollShow: {
        payrollTaxes: [{ amount: '30.00' }],
        employeeCompensations: [{ grossPay: '44.00', deductions: [{ amount: '2.50' }] }],
      },
    },
  })
})
