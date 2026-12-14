import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { LocationsFlow } from './LocationsFlow'
import { server } from '@/test/mocks/server'
import {
  basicLocation,
  getLocation,
  getMinimumWages,
  handleGetCompanyLocations,
} from '@/test/mocks/apis/company_locations'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { API_BASE_URL } from '@/test/constants'
import { companyEvents, componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const COMPANY_ID = 'company-123'
const unstableFeatures = { companySettingsDashboard: true }

/**
 * The list's add button, which reads "+ Add another address" — onboarding-flavoured copy
 * carried over with the screen. Same pre-existing gap as the "Continue" CTAs elsewhere in
 * this stack; tracked separately from the structural work.
 */
const ADD_ADDRESS_CTA = /Add another address/i

describe('CompanyManagement.LocationsFlow', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()

    server.use(
      handleGetCompanyLocations(() => HttpResponse.json([basicLocation])),
      getLocation,
      getMinimumWages,
      http.put(`${API_BASE_URL}/v1/locations/:location_id`, () => HttpResponse.json(basicLocation)),
    )
  })

  it('renders the SDK error card instead of the flow without the companySettingsDashboard flag', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<LocationsFlow companyId={COMPANY_ID} onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: ADD_ADDRESS_CTA })).toBeNull()

    consoleErrorSpy.mockRestore()
  })

  it('opens on the address list without an onboarding Continue', async () => {
    renderWithProviders(<LocationsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByRole('button', { name: ADD_ADDRESS_CTA })).toBeInTheDocument()
    // The list is a resting screen, so the onboarding Continue that advances the setup flow
    // must not render here.
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
  })

  it('returns an address form to the list on cancel', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LocationsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: ADD_ADDRESS_CTA }))
    await screen.findByLabelText('Street 1')
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_LOCATION_CREATE, undefined)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(await screen.findByRole('button', { name: ADD_ADDRESS_CTA })).toBeInTheDocument()
    expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL, undefined)
  })

  it('raises the onboarding and management events when an address is added', async () => {
    const user = userEvent.setup()
    server.use(
      http.post(`${API_BASE_URL}/v1/companies/:company_id/locations`, () =>
        HttpResponse.json({ ...basicLocation, uuid: 'new-location-uuid' }, { status: 201 }),
      ),
    )
    renderWithProviders(<LocationsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: ADD_ADDRESS_CTA }))
    await user.type(await screen.findByLabelText('Street 1'), '123 Main Street')
    await user.type(screen.getByLabelText('City'), 'New York')
    await user.click(screen.getByLabelText('State'))
    await user.click(await screen.findByRole('option', { name: 'New York' }))
    await user.type(screen.getByLabelText('Zip'), '10005')
    await user.type(screen.getByLabelText(/Phone number/i), '9558799898')
    await user.click(await screen.findByTestId('location-submit'))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED,
        expect.anything(),
      )
    })
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_LOCATION_CREATED, expect.anything())
    expect(await screen.findByRole('button', { name: ADD_ADDRESS_CTA })).toBeInTheDocument()
  })

  it('keeps the list open on save and raises the onboarding and management events', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LocationsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: 'Location actions' }))
    await user.click(await screen.findByTestId('edit-location'))
    await screen.findByLabelText('Street 1')
    await user.click(await screen.findByTestId('location-submit'))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_LOCATIONS_UPDATED,
        expect.anything(),
      )
    })
    // The wrapper adds a signal rather than replacing one, so a partner listening for the
    // onboarding event keeps hearing it.
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_LOCATION_UPDATED, expect.anything())
    expect(await screen.findByRole('button', { name: ADD_ADDRESS_CTA })).toBeInTheDocument()
  })
})
