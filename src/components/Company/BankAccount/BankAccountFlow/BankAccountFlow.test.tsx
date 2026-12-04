import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { BankAccountFlow } from './BankAccountFlow'
import { server } from '@/test/mocks/server'
import {
  getEmptyCompanyBankAccounts,
  handleGetCompanyBankAccounts,
  handlePutCompanyBankAccountVerify,
  postCompanyBankAccount,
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

  it('opens on the add-account form when the company has no account on file', async () => {
    server.use(getEmptyCompanyBankAccounts)
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByLabelText('Routing number')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  it('raises the onboarding and management events when an account is added', async () => {
    const user = userEvent.setup()
    server.use(getEmptyCompanyBankAccounts, postCompanyBankAccount)
    renderWithProviders(<BankAccountFlow companyId={COMPANY_ID} onEvent={onEvent} />, {
      unstableFeatures,
    })

    await user.type(await screen.findByLabelText('Routing number'), '851070439')
    await user.type(screen.getByLabelText('Account number'), '123456789')
    await user.click(screen.getByTestId('bank-account-submit'))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
        expect.anything(),
      )
    })
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_BANK_ACCOUNT_CREATED,
      expect.anything(),
    )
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

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_UPDATED,
        expect.anything(),
      )
    })
    expect(onEvent).toHaveBeenCalledWith(
      companyEvents.COMPANY_BANK_ACCOUNT_VERIFIED,
      expect.anything(),
    )
    expect(await screen.findByText('Your bank account has been verified!')).toBeInTheDocument()
  })
})
