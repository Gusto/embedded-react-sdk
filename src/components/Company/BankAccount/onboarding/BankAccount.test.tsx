import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { BankAccount } from './BankAccount'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { getFixture } from '@/test/mocks/fixtures/getFixture'
import { server } from '@/test/mocks/server'
import {
  getCompanyBankAccounts,
  handleGetCompanyBankAccounts,
  handlePutCompanyBankAccountVerify,
} from '@/test/mocks/apis/company_bank_accounts'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { companyEvents } from '@/shared/constants'

describe('BankAccount', () => {
  beforeEach(() => {
    setupApiTestMocks()
    server.use(getCompanyBankAccounts)
  })

  it('remains editable after the "done" event instead of getting stuck on the list view', async () => {
    const user = userEvent.setup()
    const onEvent = vi.fn()

    renderWithProviders(<BankAccount companyId="company-123" onEvent={onEvent} />)

    const continueButton = await screen.findByRole('button', { name: 'Continue' })
    await user.click(continueButton)
    expect(onEvent).toHaveBeenCalledWith(companyEvents.COMPANY_BANK_ACCOUNT_DONE, undefined)

    const changeButton = await screen.findByRole('button', { name: 'Change bank account' })
    await user.click(changeButton)

    await waitFor(() => {
      expect(screen.getByLabelText('Routing number')).toBeInTheDocument()
    })
  })
  it('displays and verifies the default account when it is second', async () => {
    const fixture = await getFixture('get-v1-companies-company_id-bank_accounts')
    const account = fixture[0]
    const selected = {
      ...account,
      uuid: 'default-bank',
      hidden_account_number: 'XXXX2222',
      default: true,
      verification_status: 'ready_for_verification',
    }
    let verificationPath: string | undefined
    const verifyResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      verificationPath = new URL(request.url).pathname
      return HttpResponse.json({ ...selected, verification_status: 'verified' })
    })
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([
          { ...account, default: false, hidden_account_number: 'XXXX1111' },
          selected,
        ]),
      ),
      handlePutCompanyBankAccountVerify(verifyResolver),
    )
    const onEvent = vi.fn()
    const user = userEvent.setup()
    renderWithProviders(<BankAccount companyId="company-123" onEvent={onEvent} />)
    expect(await screen.findByText('XXXX2222')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Verify bank account' }))
    await user.type(await screen.findByLabelText('Test deposit #1'), '0.61')
    await user.type(screen.getByLabelText('Test deposit #2'), '0.78')
    await user.click(screen.getByTestId('bank-account-verify-submit'))
    await waitFor(() => {
      expect(verifyResolver).toHaveBeenCalledTimes(1)
    })
    expect(verificationPath).toBe('/v1/companies/company-123/bank_accounts/default-bank/verify')
  })
})
