import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { useEffect, useId, useState } from 'react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import {
  SplitPaymentsFormBody,
  type SplitPaymentsFormBodyDictionary,
} from './SplitPaymentsFormBody'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import type { NumberInputProps } from '@/components/Common/UI/NumberInput/NumberInputTypes'
import { ComponentsProvider } from '@/contexts/ComponentAdapter/ComponentsProvider'
import { defaultComponents } from '@/contexts/ComponentAdapter/adapters/defaultComponentAdapter'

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

function CustomNumberInput({
  name,
  id,
  label,
  value,
  onChange,
  onBlur,
  inputRef,
  isDisabled,
  isRequired,
  isInvalid,
  errorMessage,
  format,
  minimumFractionDigits,
  maximumFractionDigits,
  adornmentStart,
}: NumberInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const maximumDigits = maximumFractionDigits ?? (format === 'currency' ? 2 : 0)
  const formatter = new Intl.NumberFormat('en-US', {
    useGrouping: false,
    minimumFractionDigits: minimumFractionDigits ?? (format === 'currency' ? 2 : 0),
    maximumFractionDigits: maximumDigits,
  })
  const formattedValue = value === undefined || Number.isNaN(value) ? '' : formatter.format(value)
  const [draft, setDraft] = useState(formattedValue)
  useEffect(() => {
    setDraft(formattedValue)
  }, [formattedValue])

  return (
    <div
      data-testid={`custom-number-${name}`}
      data-format={format}
      data-maximum-fraction-digits={maximumFractionDigits}
    >
      <label htmlFor={inputId}>{label}</label>
      <span>{adornmentStart}</span>
      <input
        id={inputId}
        name={name}
        ref={inputRef}
        value={draft}
        disabled={isDisabled}
        required={isRequired}
        aria-invalid={isInvalid}
        aria-describedby={errorMessage ? `${inputId}-error` : undefined}
        onChange={event => {
          setDraft(event.currentTarget.value)
        }}
        onBlur={() => {
          const parsed = draft === '' ? Number.NaN : Number(draft)
          const committed = Number.isFinite(parsed) ? Number(parsed.toFixed(maximumDigits)) : parsed
          setDraft(Number.isNaN(committed) ? '' : formatter.format(committed))
          onChange?.(committed)
          onBlur?.()
        }}
      />
      {errorMessage && <span id={`${inputId}-error`}>{errorMessage}</span>}
    </div>
  )
}

vi.mock('@/hooks/useContainerBreakpoints/useContainerBreakpoints', async () => {
  const actual = await vi.importActual('@/hooks/useContainerBreakpoints/useContainerBreakpoints')
  return {
    ...actual,
    default: () => ['base', 'small', 'medium', 'large'],
    useContainerBreakpoints: () => ['base', 'small', 'medium', 'large'],
  }
})

describe('SplitPaymentsFormBody', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  it.each([
    { mode: 'Fixed amount', value: '-1', displayValue: '-1.00' },
    { mode: 'Fixed amount', value: '21474836.48', displayValue: '21,474,836.48' },
    { mode: 'Percentage', value: '60.5' },
    { mode: 'Percentage', value: '-1' },
  ])(
    'rejects $value in $mode without rounding or saving',
    async ({ mode, value, displayValue = value }) => {
      mockTwoBankAccounts()
      const updateResolver = vi.fn<HttpResponseResolver>(() =>
        HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS),
      )
      server.use(
        http.put(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(
        <SplitPaymentsFormBody employeeId="employee-123" onSaved={vi.fn()} onCancel={vi.fn()} />,
      )
      await user.click(await screen.findByRole('radio', { name: mode }))
      const input = screen.getByLabelText(/Chase \(XXXX0000\)/)
      await user.clear(input)
      await user.type(input, value)
      await user.tab()
      expect(input).toHaveDisplayValue(displayValue)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-invalid', 'true')
      })
      expect(updateResolver).not.toHaveBeenCalled()
    },
  )

  it.each([
    {
      mode: 'Fixed amount',
      format: 'currency',
      invalid: '21474836.48',
      corrected: '21474836.47',
      firstAmount: '21474836.47',
      remainderAmount: null,
      error: 'Enter an amount of $0 or more with up to 2 decimal places.',
    },
    {
      mode: 'Percentage',
      format: 'percent',
      invalid: '60.5',
      corrected: '60',
      firstAmount: 60,
      remainderAmount: 40,
      error: 'Percentage should be a whole number between 0 and 100',
    },
  ])(
    'validates and recovers invalid input through a custom NumberInput adapter in $mode mode',
    async ({ mode, format, invalid, corrected, firstAmount, remainderAmount, error }) => {
      mockTwoBankAccounts()
      let body: unknown
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS)
      })
      server.use(
        http.put(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, updateResolver),
      )
      const onSaved = vi.fn()
      const user = userEvent.setup()
      renderWithProviders(
        <ComponentsProvider value={{ ...defaultComponents, NumberInput: CustomNumberInput }}>
          <SplitPaymentsFormBody employeeId="employee-123" onSaved={onSaved} onCancel={vi.fn()} />
        </ComponentsProvider>,
      )
      await user.click(await screen.findByRole('radio', { name: mode }))
      const adaptedField = screen.getByTestId('custom-number-splitAmount.bank-1')
      const input = within(adaptedField).getByRole('textbox', { name: /Chase/ })
      expect(adaptedField).toHaveAttribute('data-format', format)
      expect(adaptedField).toHaveAttribute(
        'data-maximum-fraction-digits',
        mode === 'Fixed amount' ? '2' : '20',
      )
      if (mode === 'Fixed amount') {
        expect(
          within(screen.getByTestId('custom-number-splitAmount.bank-2')).getByRole('textbox'),
        ).toBeDisabled()
      }
      await user.clear(input)
      await user.type(input, invalid)
      await user.tab()
      expect(input).toHaveValue(invalid)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(error)).toBeVisible()
      expect(input).toHaveAttribute('aria-invalid', 'true')
      expect(updateResolver).not.toHaveBeenCalled()
      expect(onSaved).not.toHaveBeenCalled()

      await user.clear(input)
      await user.type(input, corrected)
      await user.tab()
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => {
        expect(onSaved).toHaveBeenCalledTimes(1)
      })
      expect(updateResolver).toHaveBeenCalledTimes(1)
      expect(body).toMatchObject({
        split_by: mode === 'Fixed amount' ? 'Amount' : 'Percentage',
        splits: [
          { uuid: 'bank-1', split_amount: firstAmount },
          { uuid: 'bank-2', split_amount: remainderAmount },
        ],
      })
    },
  )

  it.each(['default', 'custom'] as const)(
    'rounds fractional cents on blur and saves dollar strings with the %s NumberInput adapter',
    async adapter => {
      mockTwoBankAccounts()
      let body: unknown
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS)
      })
      server.use(
        http.put(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, updateResolver),
      )
      const user = userEvent.setup()
      const onSaved = vi.fn()
      const form = (
        <SplitPaymentsFormBody employeeId="employee-123" onSaved={onSaved} onCancel={vi.fn()} />
      )
      renderWithProviders(
        adapter === 'custom' ? (
          <ComponentsProvider value={{ ...defaultComponents, NumberInput: CustomNumberInput }}>
            {form}
          </ComponentsProvider>
        ) : (
          form
        ),
      )
      await user.click(await screen.findByRole('radio', { name: 'Fixed amount' }))
      const input = screen.getByLabelText(/Chase \(XXXX0000\)/)
      await user.clear(input)
      await user.type(input, '125.506')
      await user.tab()
      expect(input).toHaveDisplayValue('125.51')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => {
        expect(onSaved).toHaveBeenCalledTimes(1)
      })
      expect(updateResolver).toHaveBeenCalledTimes(1)
      expect(body).toMatchObject({
        split_by: 'Amount',
        splits: [
          { uuid: 'bank-1', split_amount: '125.51' },
          { uuid: 'bank-2', split_amount: null },
        ],
      })
    },
  )

  it('saves dollar strings and a null remainder after switching from Percentage', async () => {
    mockTwoBankAccounts()
    let body: unknown
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS)
    })
    server.use(http.put(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, updateResolver))
    const user = userEvent.setup()
    renderWithProviders(
      <SplitPaymentsFormBody employeeId="employee-123" onSaved={vi.fn()} onCancel={vi.fn()} />,
    )
    await user.click(await screen.findByRole('radio', { name: 'Fixed amount' }))
    const input = screen.getByLabelText(/Chase \(XXXX0000\)/)
    expect(Number((input as HTMLInputElement).value)).toBe(0)
    await user.clear(input)
    await user.type(input, '125.50')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    expect(body).toMatchObject({
      split_by: 'Amount',
      splits: [
        { uuid: 'bank-1', split_amount: '125.50', priority: 1 },
        { uuid: 'bank-2', split_amount: null, priority: 2 },
      ],
    })
  })

  it('saves numeric integers after switching Amount to Percentage through the fields', async () => {
    mockTwoBankAccounts()
    server.use(
      http.get(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, () =>
        HttpResponse.json({
          ...PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS,
          split_by: 'Amount',
          splits: [
            { ...PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS.splits[0], split_amount: '125.50' },
            { ...PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS.splits[1], split_amount: null },
          ],
        }),
      ),
    )
    let body: unknown
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(PERCENTAGE_PAYMENT_METHOD_TWO_SPLITS)
    })
    server.use(http.put(`${API_BASE_URL}/v1/employees/:employee_id/payment_method`, updateResolver))
    const user = userEvent.setup()
    renderWithProviders(
      <SplitPaymentsFormBody employeeId="employee-123" onSaved={vi.fn()} onCancel={vi.fn()} />,
    )
    await user.click(await screen.findByRole('radio', { name: 'Percentage' }))
    const first = screen.getByLabelText(/Chase \(XXXX0000\)/)
    const second = screen.getByLabelText(/Wells Fargo \(XXXX1111\)/)
    await user.clear(first)
    await user.type(first, '33')
    await user.clear(second)
    await user.type(second, '67')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    expect(body).toMatchObject({
      split_by: 'Percentage',
      splits: [
        { uuid: 'bank-1', split_amount: 33 },
        { uuid: 'bank-2', split_amount: 67 },
      ],
    })
  })

  it('renders split fields, interpolated account labels, and default action copy', async () => {
    mockTwoBankAccounts()
    renderWithProviders(
      <SplitPaymentsFormBody employeeId="employee-123" onSaved={vi.fn()} onCancel={vi.fn()} />,
    )

    await waitFor(
      () => {
        expect(screen.getByRole('radio', { name: 'Percentage' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )
    expect(screen.getByRole('radio', { name: 'Fixed amount' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Chase \(XXXX0000\)/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Wells Fargo \(XXXX1111\)/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('calls onSaved with the updated payment method when percentages total 100', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    mockTwoBankAccounts()
    renderWithProviders(
      <SplitPaymentsFormBody employeeId="employee-123" onSaved={onSaved} onCancel={vi.fn()} />,
    )

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(expect.any(Object))
    })
  })

  it('calls onCancel when the cancel button is clicked', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    mockTwoBankAccounts()
    renderWithProviders(
      <SplitPaymentsFormBody employeeId="employee-123" onSaved={vi.fn()} onCancel={onCancel} />,
    )

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('renders strings from the dictionary prop in place of the defaults', async () => {
    const dictionary: SplitPaymentsFormBodyDictionary = {
      en: {
        title: 'Distribute your paycheck',
        saveCta: 'Apply split',
        cancelCta: 'Discard',
      },
    }
    mockTwoBankAccounts()
    renderWithProviders(
      <SplitPaymentsFormBody
        employeeId="employee-123"
        dictionary={dictionary}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(
      await screen.findByRole('heading', { name: 'Distribute your paycheck' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply split' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument()
  })
})
