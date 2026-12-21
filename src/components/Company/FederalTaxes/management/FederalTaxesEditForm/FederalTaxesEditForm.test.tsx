import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { FederalTaxesEditForm } from './FederalTaxesEditForm'
import { server } from '@/test/mocks/server'
import {
  handleGetCompanyFederalTaxes,
  handleUpdateCompanyFederalTaxes,
} from '@/test/mocks/apis/company_federal_taxes'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const COMPANY_ID = 'company-123'

const fixtureFederalTaxes = {
  version: '36d35e28689e641e9e153f0324c2625a',
  tax_payer_type: 'Sole proprietor',
  taxable_as_scorp: false,
  filing_form: '944',
  has_ein: true,
  ein_verified: false,
  legal_name: 'foobarbaz',
}

describe('CompanyManagement.FederalTaxesEditForm', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()

    server.use(
      handleGetCompanyFederalTaxes(() => HttpResponse.json(fixtureFederalTaxes)),
      handleUpdateCompanyFederalTaxes(() => HttpResponse.json(fixtureFederalTaxes)),
    )
  })

  it('saves with Save instead of Continue and raises both the onboarding and management events', async () => {
    const user = userEvent.setup()
    renderWithProviders(<FederalTaxesEditForm companyId={COMPANY_ID} onEvent={onEvent} />)

    await screen.findByText('Federal Tax Information')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_FEDERAL_TAXES_UPDATED,
        expect.anything(),
      )
    })
    // The wrapper adds a signal rather than replacing one, so a partner listening for the
    // onboarding events keeps hearing them.
    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_FEDERAL_TAXES_UPDATED,
      expect.anything(),
    )
    expect(onEvent).toHaveBeenCalledWith(componentEvents.COMPANY_FEDERAL_TAXES_DONE, undefined)
  })

  it('shows the legal entity name and EIN as read-only, and saves without changing them', async () => {
    const user = userEvent.setup()
    let updateBody: Record<string, unknown> | null = null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json(fixtureFederalTaxes)
    })
    server.use(handleUpdateCompanyFederalTaxes(updateResolver))
    renderWithProviders(<FederalTaxesEditForm companyId={COMPANY_ID} onEvent={onEvent} />)

    const legalName = await screen.findByLabelText(/Legal entity name/)
    expect(legalName).toBeDisabled()
    expect(legalName).toHaveValue('foobarbaz')
    expect(screen.getByLabelText(/Federal EIN/)).toBeDisabled()
    expect(
      screen.getByText("The EIN can't be changed after onboarding. Contact support to update it."),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "The legal entity name can't be changed after onboarding. Contact support to update it.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Filing form|Federal filing form/)).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    expect(updateBody).toMatchObject({
      legal_name: 'foobarbaz',
      version: fixtureFederalTaxes.version,
    })
  })

  it('keeps the legal entity name editable until one is on file', async () => {
    const user = userEvent.setup()
    let updateBody: Record<string, unknown> | null = null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json({ ...fixtureFederalTaxes, legal_name: 'Acme Inc' })
    })
    const { legal_name: _legalName, ...taxesWithoutLegalName } = fixtureFederalTaxes
    server.use(
      handleGetCompanyFederalTaxes(() => HttpResponse.json(taxesWithoutLegalName)),
      handleUpdateCompanyFederalTaxes(updateResolver),
    )
    renderWithProviders(<FederalTaxesEditForm companyId={COMPANY_ID} onEvent={onEvent} />)

    const legalName = await screen.findByLabelText(/Legal entity name/)
    expect(legalName).toBeEnabled()
    expect(screen.getByLabelText(/Federal EIN/)).toBeDisabled()

    await user.type(legalName, 'Acme Inc')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    expect(updateBody).toMatchObject({ legal_name: 'Acme Inc' })
  })
})
