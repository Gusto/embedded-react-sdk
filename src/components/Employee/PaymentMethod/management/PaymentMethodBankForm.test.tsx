import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { PaymentMethodBankForm } from './PaymentMethodBankForm'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'

const CREATED_BANK_ACCOUNT = {
  uuid: 'new-account-uuid',
  employee_uuid: 'employee-123',
  account_type: 'Checking',
  name: 'Test Account',
  routing_number: '011401533',
  hidden_account_number: 'XXXX6789',
}

describe('PaymentMethodBankForm (standalone)', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
  })

  it('creates a bank account and fires EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_BANK_FORM_SUBMITTED with the created account', async () => {
    const user = userEvent.setup()
    let createBankAccountBody: Record<string, unknown> | null = null
    const createBankAccountResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      createBankAccountBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json(CREATED_BANK_ACCOUNT, { status: 201 })
    })
    server.use(
      http.post(
        `${API_BASE_URL}/v1/employees/:employee_id/bank_accounts`,
        createBankAccountResolver,
      ),
    )

    renderWithProviders(<PaymentMethodBankForm employeeId="employee-123" onEvent={onEvent} />)

    await user.type(await screen.findByLabelText('Account nickname'), 'Test Account')
    await user.type(screen.getByLabelText('Routing number'), '011401533')
    await user.type(screen.getByLabelText('Account number'), '123456789')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_BANK_FORM_SUBMITTED,
        expect.objectContaining({
          uuid: 'new-account-uuid',
          name: 'Test Account',
          hiddenAccountNumber: 'XXXX6789',
        }),
      )
    })
    expect(createBankAccountResolver).toHaveBeenCalledTimes(1)
    expect(createBankAccountBody).toMatchObject({
      name: 'Test Account',
      routing_number: '011401533',
      account_number: '123456789',
    })
  })

  it('fires EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_BANK_FORM_CANCELLED when Cancel is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PaymentMethodBankForm employeeId="employee-123" onEvent={onEvent} />)

    await user.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_BANK_FORM_CANCELLED,
    )
  })

  it('shows required-field errors when submitting an empty form', async () => {
    const user = userEvent.setup()
    const createBankAccountResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(CREATED_BANK_ACCOUNT, { status: 201 }),
    )
    server.use(
      http.post(
        `${API_BASE_URL}/v1/employees/:employee_id/bank_accounts`,
        createBankAccountResolver,
      ),
    )

    renderWithProviders(<PaymentMethodBankForm employeeId="employee-123" onEvent={onEvent} />)

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Account name is required')).toBeInTheDocument()
    expect(screen.getByText('Routing number should be a number (9 digits)')).toBeInTheDocument()
    expect(screen.getByText('Account number is a required field')).toBeInTheDocument()
    expect(createBankAccountResolver).not.toHaveBeenCalled()
  })

  it('shows a format error when the routing number is not 9 digits', async () => {
    const user = userEvent.setup()
    const createBankAccountResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(CREATED_BANK_ACCOUNT, { status: 201 }),
    )
    server.use(
      http.post(
        `${API_BASE_URL}/v1/employees/:employee_id/bank_accounts`,
        createBankAccountResolver,
      ),
    )

    renderWithProviders(<PaymentMethodBankForm employeeId="employee-123" onEvent={onEvent} />)

    await user.type(await screen.findByLabelText('Account nickname'), 'Test')
    await user.type(screen.getByLabelText('Routing number'), '12')
    await user.type(screen.getByLabelText('Account number'), '123456789')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText('Routing number should be a number (9 digits)'),
    ).toBeInTheDocument()
    expect(createBankAccountResolver).not.toHaveBeenCalled()
  })
})
