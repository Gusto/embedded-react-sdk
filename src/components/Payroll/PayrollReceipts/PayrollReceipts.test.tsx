import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { PayrollReceipts } from './PayrollReceipts'
import { handleGetPayrollReceipt } from '@/test/mocks/apis/payrolls'
import { server } from '@/test/mocks/server'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const sharedFields = {
  company_uuid: 'company-123',
  name_of_sender: 'Capture Inc.',
  name_of_recipient: 'Payroll Recipients',
  recipient_notice: 'Payroll recipients include the employees listed below.',
  debit_date: 'Sep 24, 2025',
  license: 'Licensed money transmitter.',
  totals: {
    net_pay_debit: '20567.85',
    reimbursement_debit: '0.00',
    child_support_debit: '0.00',
    tax_debit: '8647.83',
    company_debit: '29155.68',
  },
  taxes: [],
  licensee: {
    name: 'Gusto, Zenpayroll Inc.',
    address: '525 20th St',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94107',
    phoneNumber: '4157778888',
  },
}

const makeEmployee = (index: number) => ({
  employee_uuid: `emp-${index}`,
  employee_first_name: `First${index}`,
  employee_last_name: `Last${index}`,
  payment_method: 'Direct Deposit',
  net_pay: '100.00',
  total_tax: '20.00',
  total_garnishments: '0.00',
  child_support_garnishment: '0.00',
  total_reimbursement: '0.00',
})

describe('PayrollReceipts', () => {
  it('applies custom className', async () => {
    server.use(
      handleGetPayrollReceipt(() =>
        HttpResponse.json(
          {
            payroll_uuid: 'payroll-uuid',
            ...sharedFields,
            employee_compensations: [],
          },
          { headers: { 'x-total-pages': '1', 'x-total-count': '0' } },
        ),
      ),
    )

    const { container } = renderWithProviders(
      <PayrollReceipts payrollId="payroll-uuid" onEvent={vi.fn()} className="custom-class" />,
    )

    await screen.findByText('Capture Inc.')
    expect(container.querySelector('.custom-class')).toBeInTheDocument()
  })

  it('fetches every page of employee compensations and shows them all, with no pagination controls', async () => {
    const firstPageEmployees = Array.from({ length: 25 }, (_, i) => makeEmployee(i))
    const secondPageEmployees = Array.from({ length: 25 }, (_, i) => makeEmployee(i + 25))
    const thirdPageEmployees = Array.from({ length: 24 }, (_, i) => makeEmployee(i + 50))

    const requestedPages: (string | null)[] = []
    const receiptResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      const url = new URL(request.url)
      const page = url.searchParams.get('page')
      requestedPages.push(page)
      expect(url.searchParams.get('per')).toBe('100')

      const employeeCompensationsByPage: Record<string, typeof firstPageEmployees> = {
        '1': firstPageEmployees,
        '2': secondPageEmployees,
        '3': thirdPageEmployees,
      }
      const employee_compensations = employeeCompensationsByPage[page ?? '1'] ?? []

      return HttpResponse.json(
        {
          payroll_uuid: 'payroll-uuid-74',
          ...sharedFields,
          employee_compensations,
        },
        { headers: { 'x-total-pages': '3', 'x-total-count': '74' } },
      )
    })
    server.use(handleGetPayrollReceipt(receiptResolver))

    renderWithProviders(<PayrollReceipts payrollId="payroll-uuid-74" onEvent={vi.fn()} />)

    // An employee that only exists on the third server page must still render.
    await screen.findByText('First73 Last73')
    // And the first page's employees are still there alongside it.
    expect(screen.getByText('First0 Last0')).toBeInTheDocument()

    expect(receiptResolver).toHaveBeenCalledTimes(3)
    expect(requestedPages.sort()).toEqual(['1', '2', '3'])

    const employeeTable = screen.getByRole('grid', { name: /employees/i })
    expect(within(employeeTable).getAllByRole('row')).toHaveLength(
      firstPageEmployees.length + secondPageEmployees.length + thirdPageEmployees.length + 2, // header row + footer row
    )
    expect(within(employeeTable).getByText('74 employees in this payroll')).toBeInTheDocument()

    // No pagination controls -- every employee renders inline in one flat, printable list.
    expect(screen.queryAllByRole('button', { name: /next|previous|page/i })).toHaveLength(0)
  })
})
