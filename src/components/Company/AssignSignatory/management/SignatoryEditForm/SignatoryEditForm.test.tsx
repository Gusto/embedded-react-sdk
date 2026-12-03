import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { SignatoryEditForm } from './SignatoryEditForm'
import { server } from '@/test/mocks/server'
import {
  handleGetAllSignatories,
  handleUpdateSignatory,
} from '@/test/mocks/apis/company_signatories'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { companyEvents, componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const COMPANY_ID = 'company-123'
const unstableFeatures = { companySettingsDashboard: true }

const fixtureSignatory = {
  uuid: 'signatory-123',
  first_name: 'John',
  last_name: 'Doe',
  email: 'john.doe@example.com',
  title: 'CEO',
  has_ssn: true,
  phone: '(555) 123-4567',
  birthday: '1980-01-01',
  version: 'abc123',
  home_address: {
    street_1: '123 Main St',
    street_2: 'Apt 4B',
    city: 'San Francisco',
    state: 'CA',
    zip: '94105',
    country: 'USA',
  },
}

describe('CompanyManagement.SignatoryEditForm', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()

    server.use(
      handleGetAllSignatories(() => HttpResponse.json([fixtureSignatory])),
      handleUpdateSignatory(() => HttpResponse.json(fixtureSignatory)),
    )
  })

  it('renders the SDK error card instead of the form without the companySettingsDashboard flag', async () => {
    // The flag check throws above BaseBoundaries; GustoProvider's top-level ErrorBoundary
    // catches it and renders InternalError in place of the form.
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<SignatoryEditForm companyId={COMPANY_ID} onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()
    expect(screen.queryByText('Signatory person details')).toBeNull()

    consoleErrorSpy.mockRestore()
  })

  it('amends the signatory it is given and raises the management event alongside the onboarding one', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <SignatoryEditForm
        companyId={COMPANY_ID}
        signatoryId={fixtureSignatory.uuid}
        onEvent={onEvent}
      />,
      { unstableFeatures },
    )

    await screen.findByText('Signatory person details')
    expect(screen.getByLabelText('First name')).toHaveValue('John')

    await user.click(screen.getByRole('button', { name: 'Sign documents' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_SIGNATORY_UPDATED,
        undefined,
      )
    })
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_SIGNATORY_UPDATED,
      expect.objectContaining({ uuid: fixtureSignatory.uuid }),
    )
    expect(onEvent).toHaveBeenCalledWith(componentEvents.COMPANY_ASSIGN_SIGNATORY_DONE, undefined)
  })
})
