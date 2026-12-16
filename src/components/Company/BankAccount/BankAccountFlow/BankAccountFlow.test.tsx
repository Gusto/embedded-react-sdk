import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { BankAccountFlow } from './BankAccountFlow'
import { server } from '@/test/mocks/server'
import {
  getEmptyCompanyBankAccounts,
  handleGetCompanyBankAccounts,
  handlePostCompanyBankAccount,
  handlePutCompanyBankAccountVerify,
} from '@/test/mocks/apis/company_bank_accounts'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { companyEvents, componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const COMPANY_ID = 'company-123'
const unstableFeatures = { companySettingsDashboard: true }

const readyForVerification = {
  uuid: '1263eae5-4411-48d9-bd6d-18ed93082e65',
  company_uuid: COMPANY_ID,
  account_type: 'Checking',
  routing_number: '851070439',
  hidden_account_number: 'XXXX4087',
  verification_status: 'ready_for_verification',
  verification_type: 'bank_deposits',
  name: 'Employer Funding Account',
  funding_method_uuid: 'default-funding-method',
  default: true,
  reverse_wire_enabled: false,
}

const newAccount = {
  ...readyForVerification,
  uuid: 'new-account-uuid',
  funding_method_uuid: 'new-funding-method',
  hidden_account_number: 'XXXX6789',
  verification_status: 'awaiting_deposits',
}

function serveAccountsUntilCreated(accountsBeforeCreate: Array<typeof readyForVerification>) {
  let created = false
  server.use(
    handleGetCompanyBankAccounts(() =>
      HttpResponse.json(created ? [newAccount] : accountsBeforeCreate),
    ),
    handlePostCompanyBankAccount(() => {
      created = true
      return HttpResponse.json(newAccount, { status: 201 })
    }),
  )
}

async function submitAccountForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Routing number'), '851070439')
  await user.type(screen.getByLabelText('Account number'), '123456789')
  await user.click(screen.getByTestId('bank-account-submit'))
}

describe('CompanyManagement.BankAccountFlow', () => {
  const onEvent = vi.fn()
  let verified: boolean

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
    verified = false

    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([
          {
            ...readyForVerification,
            verification_status: verified ? 'verified' : 'ready_for_verification',
          },
        ]),
      ),
      handlePutCompanyBankAccountVerify(() => {
        verified = true
        return HttpResponse.json({ ...readyForVerification, verification_status: 'verified' })
      }),
    )
  })

  it('renders the SDK error card instead of the flow without the companySettingsDashboard flag', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Change bank account/i })).toBeNull()

    consoleErrorSpy.mockRestore()
  })

  it('opens on the account details without an onboarding Continue', async () => {
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    // Change and Verify both survive; only the onboarding Continue is dropped.
    expect(await screen.findByRole('button', { name: /Change bank account/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Verify bank account/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
  })

  it('displays and verifies the marked default when it is second in the response', async () => {
    let verificationPath: string | undefined
    const verifyResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      verificationPath = new URL(request.url).pathname
      return HttpResponse.json({ ...readyForVerification, verification_status: 'verified' })
    })
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([
          {
            ...readyForVerification,
            uuid: 'other-account',
            funding_method_uuid: 'other-funding',
            default: false,
            hidden_account_number: 'XXXX1111',
          },
          readyForVerification,
        ]),
      ),
      handlePutCompanyBankAccountVerify(verifyResolver),
    )
    const user = userEvent.setup()
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })
    expect(await screen.findByText('XXXX4087')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Verify bank account/i }))
    await user.type(await screen.findByLabelText('Test deposit #1'), '0.61')
    await user.type(screen.getByLabelText('Test deposit #2'), '0.78')
    await user.click(screen.getByTestId('bank-account-verify-submit'))
    await waitFor(() => {
      expect(verifyResolver).toHaveBeenCalledTimes(1)
    })
    expect(verificationPath).toBe(
      `/v1/companies/${COMPANY_ID}/bank_accounts/${readyForVerification.uuid}/verify`,
    )
  })

  it('opens on the add-account form when the company has no account on file', async () => {
    server.use(getEmptyCompanyBankAccounts)
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByLabelText('Routing number')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  it('moves from the add-account form to the new account details, raising both events', async () => {
    const user = userEvent.setup()
    serveAccountsUntilCreated([])
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await submitAccountForm(user)

    expect(await screen.findByText('XXXX6789')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Change bank account/i })).toBeInTheDocument()
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_BANK_ACCOUNT_CREATED,
      expect.objectContaining({ uuid: 'new-account-uuid' }),
    )
    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
      expect.objectContaining({ uuid: 'new-account-uuid' }),
    )
  })

  it('replaces the account through the form and returns to the new details, raising both events', async () => {
    const user = userEvent.setup()
    serveAccountsUntilCreated([readyForVerification])
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Change bank account/i }))
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_BANK_ACCOUNT_CHANGE, undefined)
    await submitAccountForm(user)

    expect(await screen.findByText('XXXX6789')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Change bank account/i })).toBeInTheDocument()
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_BANK_ACCOUNT_CREATED,
      expect.objectContaining({ uuid: 'new-account-uuid' }),
    )
    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
      expect.objectContaining({ uuid: 'new-account-uuid' }),
    )
  })

  it('returns the account form to the existing details on cancel while replacing an account', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Change bank account/i }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(await screen.findByText('XXXX4087')).toBeInTheDocument()
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_BANK_ACCOUNT_CANCEL, undefined)
  })

  it('starts over on the details of the new company when companyId changes', async () => {
    const user = userEvent.setup()
    const { rerender } = renderWithProviders(
      <BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />,
      { unstableFeatures },
    )

    await user.click(await screen.findByRole('button', { name: /Change bank account/i }))
    expect(await screen.findByLabelText('Routing number')).toBeInTheDocument()

    rerender(<BankAccountFlow companyId="company-456" onEvent={onEvent} />)

    expect(await screen.findByRole('button', { name: /Change bank account/i })).toBeInTheDocument()
  })

  it('returns the verification form to the account details on cancel', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Verify bank account/i }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(await screen.findByRole('button', { name: /Change bank account/i })).toBeInTheDocument()
    expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL, undefined)
  })

  it('keeps the verified confirmation after the account refetches, and raises both events', async () => {
    // Verifying invalidates the account query, so the details refetch a now-verified account.
    // A machine rebuilt when that account changes would restart on the details and drop the
    // confirmation raised by the verification that just happened.
    const user = userEvent.setup()
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.click(await screen.findByRole('button', { name: /Verify bank account/i }))
    await user.type(await screen.findByLabelText('Test deposit #1'), '0.61')
    await user.type(screen.getByLabelText('Test deposit #2'), '0.78')
    await user.click(screen.getByTestId('bank-account-verify-submit'))

    expect(await screen.findByText('Your bank account has been verified!')).toBeInTheDocument()
    // The confirmation renders before the refetched account reaches the screen. Verify is only
    // withdrawn once that verified account has rendered, so the confirmation is asserted again
    // from that point on rather than racing the refetch.
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Verify bank account/i })).toBeNull()
    })
    expect(screen.getByText('Your bank account has been verified!')).toBeInTheDocument()
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_BANK_ACCOUNT_VERIFIED,
      expect.anything(),
    )
    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
      expect.anything(),
    )
  })
})
