import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { PaymentMethodSplitForm } from './PaymentMethodSplitForm'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'

const TWO_BANK_ACCOUNTS = [
  {
    uuid: 'bank-1',
    employee_uuid: 'employee-123',
    account_type: 'Checking',
    name: 'Chase',
    routing_number: '011401533',
    hidden_account_number: 'XXXX0000',
  },
  {
    uuid: 'bank-2',
    employee_uuid: 'employee-123',
    account_type: 'Savings',
    name: 'Wells Fargo',
    routing_number: '121000248',
    hidden_account_number: 'XXXX1111',
  },
]

const PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS = {
  version: 'ad88c4e3c40f122582e425030d5c2771',
  type: 'Direct Deposit',
  split_by: 'Percentage',
  splits: [
    {
      uuid: 'bank-1',
      name: 'Chase',
      hidden_account_number: 'XXXX0000',
      priority: 1,
      split_amount: 60,
    },
    {
      uuid: 'bank-2',
      name: 'Wells Fargo',
      hidden_account_number: 'XXXX1111',
      priority: 2,
      split_amount: 40,
    },
  ],
}

const mockTwoBankAccounts = () => {
  server.use(
    http.get(`${API_BASE_URL}/v1/employees/:employee_id/bank_accounts`, () =>
      HttpResponse.json(TWO_BANK_ACCOUNTS),
    ),
    http.get(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, () =>
      HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS),
    ),
  )
}

describe('PaymentMethodSplitForm (standalone)', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    mockTwoBankAccounts()
    onEvent.mockClear()
  })

  it('renders percentage fields for each bank account', async () => {
    renderWithProviders(<PaymentMethodSplitForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('radio', { name: 'Percentage' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(screen.getByRole('radio', { name: 'Percentage' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Fixed amount' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Chase \(XXXX0000\)/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Wells Fargo \(XXXX1111\)/)).toBeInTheDocument()
  })

  it('switches to Fixed amount mode and renders the reorderable list', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PaymentMethodSplitForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('radio', { name: 'Fixed amount' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('radio', { name: 'Fixed amount' }))

    const list = await screen.findByRole('list', { name: 'Reorderable list of bank accounts' })
    expect(within(list).getByLabelText(/Chase \(XXXX0000\)/)).toBeInTheDocument()
    expect(within(list).getByLabelText(/Wells Fargo \(XXXX1111\)/)).toBeInTheDocument()
  })

  it('fires EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_SPLIT_FORM_SUBMITTED with the updated payment method when saved', async () => {
    const user = userEvent.setup()
    const updatePaymentMethodResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS),
    )
    server.use(
      http.put(
        `${API_BASE_URL}/v1/employees/:employee_id/payment_method`,
        updatePaymentMethodResolver,
      ),
    )

    renderWithProviders(<PaymentMethodSplitForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_SPLIT_FORM_SUBMITTED,
        expect.objectContaining({
          version: PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS.version,
          type: 'Direct Deposit',
          splitBy: 'Percentage',
        }),
      )
    })
    expect(updatePaymentMethodResolver).toHaveBeenCalledTimes(1)
  })

  it('fires EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_SPLIT_FORM_CANCELLED when Cancel is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PaymentMethodSplitForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.EMPLOYEE_MANAGEMENT_PAYMENT_METHOD_SPLIT_FORM_CANCELLED,
    )
  })
})
