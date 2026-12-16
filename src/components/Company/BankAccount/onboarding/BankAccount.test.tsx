import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { BankAccount } from './BankAccount'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { getFixture } from '@/test/mocks/fixtures/getFixture'
import { server } from '@/test/mocks/server'
import {
  getCompanyBankAccounts,
  handleGetCompanyBankAccounts,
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
  it('displays the default account when it is second', async () => {
    const fixture = await getFixture('get-v1-companies-company_id-bank_accounts')
    const account = fixture[0]
    server.use(
      handleGetCompanyBankAccounts(() =>
        HttpResponse.json([
          { ...account, default: false, hidden_account_number: 'XXXX1111' },
          { ...account, uuid: 'default-bank', default: true, hidden_account_number: 'XXXX2222' },
        ]),
      ),
    )

    renderWithProviders(<BankAccount companyId="company-123" onEvent={vi.fn()} />)

    expect(await screen.findByText('XXXX2222')).toBeInTheDocument()
  })
})
