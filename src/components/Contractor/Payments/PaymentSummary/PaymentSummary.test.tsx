import { Suspense } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { PaymentSummary } from './PaymentSummary'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { handleGetCompanyBankAccounts } from '@/test/mocks/apis/company_bank_accounts'
import { getFixture } from '@/test/mocks/fixtures/getFixture'
import { server } from '@/test/mocks/server'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

beforeEach(() => {
  setupApiTestMocks()
})

it('shows the default debit account when it is second in the response', async () => {
  const fixture = await getFixture('get-v1-companies-company_id-bank_accounts')
  server.use(
    handleGetCompanyBankAccounts(() =>
      HttpResponse.json([
        { ...fixture[0], default: false, hidden_account_number: 'XXXX1111' },
        { ...fixture[0], uuid: 'default-bank', default: true, hidden_account_number: 'XXXX2222' },
      ]),
    ),
  )
  renderWithProviders(
    <Suspense fallback={null}>
      <PaymentSummary
        companyId="company-123"
        paymentGroupId="payment-group-123"
        onEvent={vi.fn()}
      />
    </Suspense>,
  )
  expect(await screen.findByText('XXXX2222')).toBeInTheDocument()
})
