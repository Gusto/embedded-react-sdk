import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { BankAccountCard } from './BankAccountCard'
import { server } from '@/test/mocks/server'
import { handleGetCompanyBankAccounts } from '@/test/mocks/apis/company_bank_accounts'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const fixtureBankAccount = {
  uuid: '1263eae5-4411-48d9-bd6d-18ed93082e65',
  company_uuid: 'company-123',
  account_type: 'Checking',
  routing_number: '851070439',
  hidden_account_number: 'XXXX4087',
  verification_status: 'verified',
  verification_type: 'bank_deposits',
  reverse_wire_enabled: false,
  funding_method_uuid: 'funding-method-1',
  default: true,
  name: 'Employer Funding Account',
}

const unstableFeatures = { companySettingsDashboard: true }

describe('BankAccountCard', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()

    server.use(handleGetCompanyBankAccounts(() => HttpResponse.json([fixtureBankAccount])))
  })

  it('renders the SDK error card instead of the card without the companySettingsDashboard flag', async () => {
    // The flag check throws; GustoProvider's top-level ErrorBoundary catches it
    // and renders InternalError in place of the card.
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    renderWithProviders(<BankAccountCard companyId="company-123" onEvent={onEvent} />)

    expect(await screen.findByTestId('internal-error-card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Manage bank account' })).toBeNull()

    consoleErrorSpy.mockRestore()
  })

  it('renders the masked account details and verification status once loaded', async () => {
    renderWithProviders(<BankAccountCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Manage bank account' })).toBeEnabled()
    })

    expect(screen.getByRole('heading', { name: 'Bank account' })).toBeInTheDocument()
    expect(screen.getByText('Employer Funding Account')).toBeInTheDocument()
    expect(screen.getByText('XXXX4087')).toBeInTheDocument()
    expect(screen.getByText('851070439')).toBeInTheDocument()
    expect(screen.getByText('Verified')).toBeInTheDocument()
  })

  it('displays the marked default account when it is second', async () => {
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([
          {
            ...fixtureBankAccount,
            default: false,
            hidden_account_number: 'XXXX1111',
            verification_status: 'awaiting_deposits',
          },
          { ...fixtureBankAccount, uuid: 'default-bank', hidden_account_number: 'XXXX2222' },
        ]),
      ),
    )

    renderWithProviders(<BankAccountCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    expect(await screen.findByText('XXXX2222')).toBeInTheDocument()
    expect(screen.getByText('Verified')).toBeInTheDocument()
  })

  it('emits the edit-requested event with the company id when Manage is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BankAccountCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Manage bank account' })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: 'Manage bank account' }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.COMPANY_MANAGEMENT_BANK_ACCOUNT_EDIT_REQUESTED,
      { companyId: 'company-123' },
    )
  })

  it('renders the empty state with an Add CTA when no account is on file', async () => {
    server.use(handleGetCompanyBankAccounts(() => HttpResponse.json([])))

    renderWithProviders(<BankAccountCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByText('No bank account yet')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Add bank account' })).toBeInTheDocument()
  })

  it('reflects a pending micro-deposit verification', async () => {
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([{ ...fixtureBankAccount, verification_status: 'awaiting_deposits' }]),
      ),
    )

    renderWithProviders(<BankAccountCard companyId="company-123" onEvent={onEvent} />, {
      unstableFeatures,
    })

    await waitFor(() => {
      expect(screen.getByText('Verification pending')).toBeInTheDocument()
    })
  })
})
