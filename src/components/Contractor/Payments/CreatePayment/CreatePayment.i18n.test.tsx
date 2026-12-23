import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { CreatePayment } from './CreatePayment'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { API_BASE_URL } from '@/test/constants'
import { handleGetContractorsList } from '@/test/mocks/apis/contractors'
import { requireDefined } from '@/test-utils/assertions'

const COMPANY_ID = 'company-123'

const hourlyContractor = {
  uuid: 'contractor-hourly',
  company_uuid: COMPANY_ID,
  wage_type: 'Hourly',
  type: 'Individual',
  first_name: 'Ada',
  last_name: 'Lovelace',
  is_active: true,
  onboarding_status: 'onboarding_completed',
  hourly_rate: '50.00',
  payment_method: 'Direct Deposit',
}

/**
 * Kept in its own file so it runs against a cold translation cache. Once any
 * earlier test has loaded the `Contractor.Payments.CreatePayment` namespace,
 * the dictionary resolves regardless of which component loaded it.
 */
describe('CreatePayment translations', () => {
  beforeEach(() => {
    setupApiTestMocks()
    server.use(
      handleGetContractorsList(() =>
        HttpResponse.json([hourlyContractor], {
          headers: { 'x-total-pages': '1', 'x-total-count': '1' },
        }),
      ),
      http.get(`${API_BASE_URL}/v1/companies/:company_uuid/payment_configs`, () =>
        HttpResponse.json({ payment_speed: '2-day', fast_payment_limit: 5000000 }),
      ),
    )
  })

  it('renders translated table and edit modal text on first mount', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CreatePayment companyId={COMPANY_ID} onEvent={vi.fn()} />)

    const [trigger] = await screen.findAllByRole('button', { name: 'Edit contractor payment' })
    expect(screen.getByText('Totals')).toBeInTheDocument()

    await user.click(requireDefined(trigger))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit contractor payment' }))

    expect(await screen.findByRole('heading', { name: 'Edit contractor pay' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
  })
})
