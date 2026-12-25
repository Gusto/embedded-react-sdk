import { Suspense } from 'react'
import { expect, describe, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import type { PayrollReceipt } from '@gusto/embedded-api/models/components/payrollreceipt'
import { PayrollReceiptsPresentation } from './PayrollReceiptsPresentation'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { mockUseContainerBreakpoints } from '@/test/setup'

const sampleReceiptData: PayrollReceipt = {
  payrollUuid: '781006e4-08f0-4bcb-b42a-5ec640f0e313',
  companyUuid: 'company-123',
  nameOfSender: 'Capture Inc.',
  nameOfRecipient: 'Payroll Recipients',
  recipientNotice: 'Payroll recipients include the employees listed below.',
  debitDate: 'Sep 24, 2025',
  license: 'Licensed money transmitter.',
  totals: {
    netPayDebit: '20567.85',
    reimbursementDebit: '0.00',
    childSupportDebit: '0.00',
    taxDebit: '8647.83',
    companyDebit: '29155.68',
  },
  taxes: [
    { name: 'Federal Income Tax', amount: '3421.05' },
    { name: 'Social Security', amount: '3335.92' },
  ],
  employeeCompensations: [
    {
      employeeUuid: 'emp-1',
      employeeFirstName: 'Hannah',
      employeeLastName: 'Arendt',
      paymentMethod: 'Direct Deposit',
      netPay: '2694.67',
      totalTax: '451.23',
      totalGarnishments: '0.00',
      childSupportGarnishment: '0.00',
      totalReimbursement: '0.00',
    },
    {
      employeeUuid: 'emp-2',
      employeeFirstName: 'Isaiah',
      employeeLastName: 'Berlin',
      paymentMethod: 'Direct Deposit',
      netPay: '180.75',
      totalTax: '30.25',
      totalGarnishments: '0.00',
      childSupportGarnishment: '0.00',
      totalReimbursement: '0.00',
    },
  ],
  licensee: {
    name: 'Gusto, Zenpayroll Inc.',
    address: '525 20th St',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94107',
    phoneNumber: '4157778888',
  },
}

describe('PayrollReceiptsPresentation', () => {
  it.each([
    { layout: 'mobile', breakpoints: ['base'] },
    { layout: 'desktop', breakpoints: ['base', 'sm'] },
  ])('uses a meaningful page heading and paragraph total on $layout', async ({ breakpoints }) => {
    mockUseContainerBreakpoints.mockReturnValue(breakpoints)
    renderWithProviders(<PayrollReceiptsPresentation receiptData={sampleReceiptData} />)

    const heading = await screen.findByRole('heading', { level: 1, name: 'Payroll receipt' })
    expect(screen.getAllByRole('heading', { level: 1 })).toEqual([heading])
    const total = screen.getByText('$29,155.68', { selector: 'p' })
    expect(total.tagName).toBe('P')
    expect(screen.queryByRole('heading', { name: '$29,155.68' })).not.toBeInTheDocument()
    expect(heading.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('lists all receipt taxes without a total and shows the tax debit separately', async () => {
    renderWithProviders(
      <Suspense fallback={<div>Loading...</div>}>
        <PayrollReceiptsPresentation
          receiptData={{
            ...sampleReceiptData,
            totals: { ...sampleReceiptData.totals, taxDebit: '835.02' },
            taxes: [
              { name: 'Federal Income Tax', amount: '835.02' },
              { name: 'New York State Disability Insurance (SDI)', amount: '1.20' },
              { name: 'NY Family Leave Insurance', amount: '8.59' },
            ],
          }}
        />
      </Suspense>,
    )

    const taxTable = await screen.findByRole('grid', { name: 'Tax' })
    expect(within(taxTable).getAllByRole('row')).toHaveLength(4)
    for (const [name, amount] of [
      ['Federal Income Tax', '$835.02'],
      ['New York State Disability Insurance (SDI)', '$1.20'],
      ['NY Family Leave Insurance', '$8.59'],
    ] as const) {
      expect(
        within(within(taxTable).getByRole('row', { name })).getByText(amount),
      ).toBeInTheDocument()
    }
    expect(within(taxTable).queryByRole('row', { name: 'Totals' })).not.toBeInTheDocument()
    expect(within(taxTable).queryByText('$844.81')).not.toBeInTheDocument()

    const debitTable = screen.getByRole('grid', { name: 'Debited' })
    expect(
      within(
        within(debitTable).getByRole('row', { name: 'Taxes (Employee and Employer)' }),
      ).getByText('$835.02'),
    ).toBeInTheDocument()
  })

  describe('mobile layout (default test breakpoint)', () => {
    beforeEach(() => {
      mockUseContainerBreakpoints.mockReturnValue(['base'])
    })

    it('renders employee breakdown footer with column labels', async () => {
      renderWithProviders(
        <Suspense fallback={<div>Loading...</div>}>
          <PayrollReceiptsPresentation receiptData={sampleReceiptData} />
        </Suspense>,
      )

      await waitFor(() => {
        expect(screen.getByText('Hannah Arendt')).toBeInTheDocument()
      })

      const allDataCards = screen.getAllByTestId('data-cards')
      const employeeDataCards = allDataCards.find(el => el.textContent.includes('Hannah Arendt'))

      const footerItems = employeeDataCards?.querySelectorAll('[role="listitem"]') ?? []
      const footerCard = footerItems[footerItems.length - 1]

      expect(footerCard?.textContent).toContain('Child support')
      expect(footerCard?.textContent).toContain('Total taxes')
      expect(footerCard?.textContent).toContain('Net pay')
    })

    it('renders employee breakdown footer with reimbursement label when enabled', async () => {
      renderWithProviders(
        <Suspense fallback={<div>Loading...</div>}>
          <PayrollReceiptsPresentation
            receiptData={{
              ...sampleReceiptData,
              totals: {
                ...sampleReceiptData.totals,
                reimbursementDebit: '500.00',
              },
              employeeCompensations: sampleReceiptData.employeeCompensations?.map((emp, index) =>
                index === 0 ? { ...emp, totalReimbursement: '500.00' } : emp,
              ),
            }}
            withReimbursements={true}
          />
        </Suspense>,
      )

      await waitFor(() => {
        expect(screen.getByText('Hannah Arendt')).toBeInTheDocument()
      })

      const allDataCards = screen.getAllByTestId('data-cards')
      const employeeDataCards = allDataCards.find(el => el.textContent.includes('Hannah Arendt'))

      const footerItems = employeeDataCards?.querySelectorAll('[role="listitem"]') ?? []
      const footerCard = footerItems[footerItems.length - 1]

      expect(footerCard?.textContent).toContain('Reimbursement')
      expect(footerCard?.textContent).toContain('Child support')
      expect(footerCard?.textContent).toContain('Total taxes')
      expect(footerCard?.textContent).toContain('Net pay')
    })
  })
})
