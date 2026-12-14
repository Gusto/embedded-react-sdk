import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { BankAccountDetail } from './BankAccountDetail'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import {
  getCompanyBankAccounts,
  getEmptyCompanyBankAccounts,
  handleGetCompanyBankAccounts,
} from '@/test/mocks/apis/company_bank_accounts'
import { server } from '@/test/mocks/server'
import { companyEvents } from '@/shared/constants'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const mockAccount = {
  uuid: '1263eae5-4411-48d9-bd6d-18ed93082e65',
  company_uuid: 'e2c4c0ce-2986-48b9-86cf-ec27f6ed9a36',
  account_type: 'Checking',
  routing_number: '851070439',
  hidden_account_number: 'XXXX4087',
  verification_status: 'awaiting_deposits',
  verification_type: 'bank_deposits',
  reverse_wire_enabled: false,
  funding_method_uuid: 'funding-method-1',
  default: true,
  name: 'Employer Funding Account',
}
describe('BankAccounts', () => {
  const onEvent = vi.fn()
  const user = userEvent.setup()
  beforeEach(() => {
    setupApiTestMocks()
    server.use(getCompanyBankAccounts)
  })

  const renderBankAccountList = () =>
    renderWithProviders(<BankAccountDetail companyId="company-123" onEvent={onEvent} />)

  it('renders empty list of bank accounts', async () => {
    server.use(getEmptyCompanyBankAccounts)
    renderBankAccountList()
    await waitFor(() => {
      expect(screen.getByTestId('internal-error-card')).toBeInTheDocument()
    })
  })
  it('renders a list of bank accounts', async () => {
    renderBankAccountList()
    await waitFor(() => {
      expect(screen.getByText('851070439')).toBeInTheDocument()
    })
  })

  it('displays the marked default account when it is second', async () => {
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([
          { ...mockAccount, default: false, hidden_account_number: 'XXXX1111' },
          { ...mockAccount, uuid: 'default-bank', hidden_account_number: 'XXXX2222' },
        ]),
      ),
    )

    renderBankAccountList()

    expect(await screen.findByText('XXXX2222')).toBeInTheDocument()
  })

  it('renders verification pending alert', async () => {
    server.use(handleGetCompanyBankAccounts(() => HttpResponse.json([mockAccount])))
    renderBankAccountList()
    await waitFor(async () => {
      expect(screen.getByText('Verification pending')).toBeInTheDocument()
      const verifyButton = await screen.findByRole('button', { name: 'Verify bank account' })
      expect(verifyButton).toBeDisabled()
    })
  })
  it('renders ready for verification alert and passes verify event on cta click', async () => {
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([{ ...mockAccount, verification_status: 'ready_for_verification' }]),
      ),
    )
    renderBankAccountList()
    await waitFor(async () => {
      expect(screen.getByText('Verify your bank account')).toBeInTheDocument()
      const verifyButton = await screen.findByRole('button', { name: 'Verify bank account' })
      expect(verifyButton).not.toBeDisabled()
      await user.click(verifyButton)
      expect(onEvent).toHaveBeenCalledWith(
        companyEvents.COMPANY_BANK_ACCOUNT_VERIFY,
        expect.anything(),
      )
    })
  })

  it('fires continue event when "continue" is clicked', async () => {
    renderBankAccountList()
    const continueButton = await screen.findByRole('button', { name: 'Continue' })
    await user.click(continueButton)

    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_BANK_ACCOUNT_DONE)
  })
  it('fires change bank account event when "change bank account" is clicked', async () => {
    renderBankAccountList()
    const changeButton = await screen.findByRole('button', { name: 'Change bank account' })
    await user.click(changeButton)

    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_BANK_ACCOUNT_CHANGE)
  })

  it('keeps the change action and drops Continue when showContinueButton is false', async () => {
    renderWithProviders(
      <BankAccountDetail companyId="company-123" onEvent={onEvent} showContinueButton={false} />,
    )

    expect(await screen.findByRole('button', { name: 'Change bank account' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull()
  })
})
