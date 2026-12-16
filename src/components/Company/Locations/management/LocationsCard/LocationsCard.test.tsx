import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { LocationsCard } from './LocationsCard'
import { server } from '@/test/mocks/server'
import { basicLocation, handleGetCompanyLocations } from '@/test/mocks/apis/company_locations'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const unstableFeatures = { companySettingsDashboard: true }

describe('LocationsCard', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()

    server.use(handleGetCompanyLocations(() => HttpResponse.json([basicLocation])))
  })

  it('renders the SDK error card instead of the card without the companySettingsDashboard flag', async () => {
    // The flag check throws; GustoProvider's top-level ErrorBoundary catches it
    // and renders InternalError in place of the card.
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<LocationsCard companyId="company-123" onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull()

    consoleErrorSpy.mockRestore()
  })

  it('renders the card title, each address, and its designation badges once loaded', async () => {
    renderWithProviders(<LocationsCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Manage locations' })).toBeEnabled()
    })

    expect(screen.getByRole('heading', { name: 'Locations' })).toBeInTheDocument()
    expect(screen.getByText('123 Main St, Apt 101')).toBeInTheDocument()
    expect(screen.getByText('Anytown, ABC 12345')).toBeInTheDocument()
    // basicLocation is mailing_address: true, filing_address: false
    expect(screen.getByText('Mailing')).toBeInTheDocument()
    expect(screen.queryByText('Filing')).toBeNull()
  })

  it('emits the edit-requested event with the company id when Manage is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LocationsCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Manage locations' })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: 'Manage locations' }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_MANAGEMENT_LOCATIONS_EDIT_REQUESTED,
      { companyId: 'company-123' },
    )
  })

  it('emits the add-requested event with the company id when Add address is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<LocationsCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Add address to locations' })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: 'Add address to locations' }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_MANAGEMENT_LOCATIONS_ADD_REQUESTED,
      { companyId: 'company-123' },
    )
  })

  it('renders the empty state when the company has no locations', async () => {
    server.use(handleGetCompanyLocations(() => HttpResponse.json([])))

    renderWithProviders(<LocationsCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByText('No locations yet')).toBeInTheDocument()
    })
  })
})
