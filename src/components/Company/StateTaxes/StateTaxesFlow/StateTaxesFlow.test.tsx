import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { StateTaxesFlow } from './StateTaxesFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { companyEvents, componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

const unstableFeatures = { companySettingsDashboard: true }

describe('CompanyManagement.StateTaxesFlow', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
  })

  it('renders the SDK error card instead of the flow without the companySettingsDashboard flag', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<StateTaxesFlow companyId="company-123" onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()

    consoleErrorSpy.mockRestore()
  })

  it('opens on a steady-state list without the Continue button', async () => {
    renderWithProviders(<StateTaxesFlow companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByRole('heading', { name: 'State taxes' })).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: /Actions for California/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Company.Management.StateTaxes')
    })

    it('overrides the heading above the list, which reads the management namespace', async () => {
      renderWithProviders(
        <StateTaxesFlow
          companyId="company-123"
          onEvent={onEvent}
          dictionary={{
            en: { 'Company.Management.StateTaxes': { manage: { title: 'Tax setup by state' } } },
          }}
        />,
        { unstableFeatures },
      )

      expect(await screen.findByRole('heading', { name: 'Tax setup by state' })).toBeInTheDocument()
    })
  })

  it('raises the onboarding and management events when a state is saved', async () => {
    const user = userEvent.setup()
    server.use(
      http.put(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
        HttpResponse.json({}),
      ),
    )
    renderWithProviders(<StateTaxesFlow companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Actions for California/i }))
    await user.click(await screen.findByTestId('edit-state-tax'))
    await user.click(await screen.findByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
        expect.objectContaining({ state: 'CA' }),
      )
    })
    // The wrapper adds a signal rather than replacing one, so a partner listening for the
    // onboarding event keeps hearing it.
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_STATE_TAX_UPDATED,
      expect.objectContaining({ state: 'CA' }),
    )
    expect(await screen.findByRole('heading', { name: 'State taxes' })).toBeInTheDocument()
  })

  it('raises the onboarding and management events when a tax rate is scheduled', async () => {
    const user = userEvent.setup()
    server.use(
      http.put(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
        HttpResponse.json({}),
      ),
    )
    renderWithProviders(<StateTaxesFlow companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Actions for California/i }))
    await user.click(await screen.findByTestId('manage-tax-rates'))

    const section = await screen.findByRole('region', { name: 'Tax Rates' })
    await user.click(within(section).getByRole('button', { name: 'Add tax rate' }))
    const dialog = await screen.findByRole('dialog')
    const rateField = within(dialog).getByLabelText(/Total Tax Rate/i)
    await user.clear(rateField)
    await user.type(rateField, '6')
    await user.click(within(dialog).getByRole('button', { name: 'Save tax rate' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_STATE_TAXES_UPDATED,
        expect.anything(),
      )
    })
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_STATE_TAX_RATE_SCHEDULED,
      expect.anything(),
    )
    // Scheduling keeps the rate history open, so several rates can be scheduled in one visit.
    expect(screen.getByRole('button', { name: 'Back to states' })).toBeInTheDocument()
  })

  it("returns a state's requirements form to the list on cancel", async () => {
    const user = userEvent.setup()
    renderWithProviders(<StateTaxesFlow companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Actions for California/i }))
    await user.click(await screen.findByTestId('edit-state-tax'))

    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_STATE_TAX_EDIT, { state: 'CA' })

    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL, undefined)
    expect(await screen.findByRole('heading', { name: 'State taxes' })).toBeInTheDocument()
  })

  it("returns a state's tax rate history to the list on cancel", async () => {
    const user = userEvent.setup()
    renderWithProviders(<StateTaxesFlow companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Actions for California/i }))
    await user.click(await screen.findByTestId('manage-tax-rates'))

    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_STATE_TAX_MANAGE_RATES, {
      state: 'CA',
    })

    await user.click(await screen.findByRole('button', { name: 'Back to states' }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL, undefined)
    expect(await screen.findByRole('heading', { name: 'State taxes' })).toBeInTheDocument()
  })
})
