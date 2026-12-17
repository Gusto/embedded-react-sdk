import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { CompanyFormsFlow } from './CompanyFormsFlow'
import { server } from '@/test/mocks/server'
import { handleGetAllCompanyForms } from '@/test/mocks/apis/company_forms'
import { handleGetAllSignatories } from '@/test/mocks/apis/company_signatories'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { companyEvents, componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

const COMPANY_ID = 'company-123'
const VIEWER_SIGNATORY_ID = 'signatory-1'
const unstableFeatures = { companySettingsDashboard: true }

const unsignedForm = {
  uuid: 'form-8655',
  name: 'US_8655',
  title: 'Form 8655 Reporting Agent Authorization',
  requires_signing: true,
}

const fixtureSignatory = {
  uuid: VIEWER_SIGNATORY_ID,
  first_name: 'Ada',
  last_name: 'Lovelace',
  email: 'ada@example.com',
  title: 'PRESIDENT',
  identity_verification_status: 'Pass',
  version: 'signatory-version',
}

describe('CompanyManagement.CompanyFormsFlow', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()

    server.use(
      handleGetAllCompanyForms(() => HttpResponse.json([unsignedForm])),
      handleGetAllSignatories(() => HttpResponse.json([fixtureSignatory])),
    )
  })

  it('renders the SDK error card instead of the flow without the companySettingsDashboard flag', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<CompanyFormsFlow companyId={COMPANY_ID} onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()
    expect(screen.queryByText(unsignedForm.title)).toBeNull()

    consoleErrorSpy.mockRestore()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Company.DocumentList')
    })

    it('overrides text on the document list', async () => {
      renderWithProviders(
        <CompanyFormsFlow
          companyId={COMPANY_ID}
          onEvent={onEvent}
          dictionary={{ en: { 'Company.DocumentList': { documentListTitle: 'Paperwork' } } }}
        />,
        { unstableFeatures },
      )

      expect(await screen.findByRole('heading', { name: 'Paperwork' })).toBeInTheDocument()
    })
  })

  it('opens on the document list without an onboarding Continue', async () => {
    renderWithProviders(<CompanyFormsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByText(unsignedForm.title)).toBeInTheDocument()
    // The list is a resting screen, so the onboarding Continue that advances the setup flow
    // must not render here.
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
  })

  it('opens on the assign-signatory screen when the company has no signatory', async () => {
    server.use(handleGetAllSignatories(() => HttpResponse.json([])))
    renderWithProviders(<CompanyFormsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByText('Signatory person details')).toBeInTheDocument()
    expect(screen.queryByText(unsignedForm.title)).toBeNull()
  })

  it('is review-only when no viewer is declared', async () => {
    renderWithProviders(<CompanyFormsFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await screen.findByText(unsignedForm.title)

    // Signing stays bound to viewerSignatoryId; inferring it would let anyone who opens the
    // flow sign the company's federal tax forms.
    expect(screen.queryByRole('button', { name: 'Sign document' })).toBeNull()
  })

  it('offers signing to the declared viewer and raises the onboarding and management events', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <CompanyFormsFlow
        companyId={COMPANY_ID}
        viewerSignatoryId={VIEWER_SIGNATORY_ID}
        onEvent={onEvent}
      />,
      { unstableFeatures },
    )

    await user.click(await screen.findByRole('button', { name: 'Sign document' }))
    await user.type(await screen.findByLabelText('Signature'), 'Ada Lovelace')
    await user.click(
      screen.getByRole('checkbox', {
        name: 'I am the signatory and I agree to sign electronically',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Sign form' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_COMPANY_FORMS_UPDATED,
        expect.anything(),
      )
    })
    // The wrapper adds a signal rather than replacing one, so a partner listening for the
    // onboarding event keeps hearing it.
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_SIGN_FORM, expect.anything())
  })
})
