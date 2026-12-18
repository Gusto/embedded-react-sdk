import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { StateTaxesEditForm } from './StateTaxesEditForm'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { companyEvents, componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const unstableFeatures = { companySettingsDashboard: true }

describe('CompanyManagement.StateTaxesEditForm', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
  })

  it('renders the SDK error card instead of the form without the companySettingsDashboard flag', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<StateTaxesEditForm companyId="company-123" state="CA" onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()

    consoleErrorSpy.mockRestore()
  })

  it('offers Save without Cancel', async () => {
    renderWithProviders(
      <StateTaxesEditForm companyId="company-123" state="CA" onEvent={onEvent} />,
      {
        unstableFeatures,
      },
    )

    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  it('saves and raises both the onboarding and management events', async () => {
    const user = userEvent.setup()
    const updateResolver = vi.fn<HttpResponseResolver>(() => HttpResponse.json({}))
    server.use(
      http.put(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, updateResolver),
    )
    renderWithProviders(
      <StateTaxesEditForm companyId="company-123" state="CA" onEvent={onEvent} />,
      {
        unstableFeatures,
      },
    )

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
        expect.objectContaining({ state: 'CA' }),
      )
    })
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_STATE_TAX_UPDATED,
      expect.objectContaining({ state: 'CA', requirementSets: expect.any(Array) }),
    )
    expect(updateResolver).toHaveBeenCalledTimes(1)
  })
})
