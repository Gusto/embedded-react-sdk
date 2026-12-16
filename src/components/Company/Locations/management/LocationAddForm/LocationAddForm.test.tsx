import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { LocationAddForm } from './LocationAddForm'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { basicLocation } from '@/test/mocks/apis/company_locations'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const unstableFeatures = { companySettingsDashboard: true }

describe('CompanyManagement.LocationAddForm', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
  })

  it('renders the SDK error card instead of the form without the companySettingsDashboard flag', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<LocationAddForm companyId="company-123" onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()

    consoleErrorSpy.mockRestore()
  })

  it('offers Save without Cancel', async () => {
    renderWithProviders(<LocationAddForm companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  it('creates the address and raises both the onboarding and management events', async () => {
    const user = userEvent.setup()
    let createBody: Record<string, unknown> | null = null
    const createResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      createBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json(
        {
          ...basicLocation,
          uuid: 'new-location-uuid',
          street_1: '1 Test Way',
          city: 'Testville',
          state: 'NY',
          zip: '10005',
          mailing_address: false,
        },
        { status: 201 },
      )
    })
    server.use(http.post(`${API_BASE_URL}/v1/companies/:company_id/locations`, createResolver))
    renderWithProviders(<LocationAddForm companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.type(await screen.findByLabelText('Street 1'), '1 Test Way')
    await user.type(screen.getByLabelText('City'), 'Testville')
    await user.click(screen.getByLabelText('State'))
    await user.click(await screen.findByRole('option', { name: 'New York' }))
    await user.type(screen.getByLabelText('Zip'), '10005')
    await user.type(screen.getByLabelText(/Phone Number/i), '2125550100')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED,
        expect.objectContaining({ uuid: 'new-location-uuid' }),
      )
    })
    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_LOCATION_CREATED,
      expect.objectContaining({ uuid: 'new-location-uuid' }),
    )
    expect(createResolver).toHaveBeenCalledTimes(1)
    expect(createBody).toMatchObject({ street_1: '1 Test Way', city: 'Testville', state: 'NY' })
  })
})
