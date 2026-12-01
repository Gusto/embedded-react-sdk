import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  EditContractorPaymentPresentation,
  type EditContractorPaymentDictionary,
} from './EditContractorPaymentPresentation'
import {
  createEditContractorPaymentFormSchema,
  type EditContractorPaymentFormValues,
} from './EditContractorPaymentFormSchema'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const dictionary: EditContractorPaymentDictionary = {
  title: 'Edit contractor pay',
  subtitle:
    'Edit contractor\'s hours, additional earnings, and reimbursements. Inputs not applicable to this contractor are disabled. Please click "Done" to apply the change.',
  hoursLabel: 'Hours',
  hoursAdornment: 'hrs',
  hoursPayDescription: (rate, total) => `${rate}/hr × hours = ${total}`,
  wageLabel: 'Fixed amount',
  bonusLabel: 'Bonus',
  reimbursementLabel: 'Reimbursement',
  paymentMethodLabel: 'Payment Method',
  cancelCta: 'Cancel',
  saveCta: 'Done',
  paymentMethods: {
    check: 'Check',
    directDeposit: 'Direct deposit',
    historicalPayment: 'Historical payment',
  },
  errors: {
    directDepositNotAvailable:
      'Direct Deposit is not available for contractors set up for Check payments',
    unsupportedPaymentMethod:
      'This payment method is not supported. Please select Check or Direct Deposit.',
  },
}

const renderPresentation = (defaultValues: Partial<EditContractorPaymentFormValues>) => {
  const Harness = () => {
    const formMethods = useForm<EditContractorPaymentFormValues>({
      defaultValues: {
        wageType: 'Hourly',
        paymentMethod: 'Check',
        contractorUuid: 'contractor-1',
        ...defaultValues,
      },
    })

    return (
      <EditContractorPaymentPresentation
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        formMethods={formMethods}
        allowedPaymentMethods={['Check', 'Direct Deposit']}
        dictionary={dictionary}
      />
    )
  }

  return renderWithProviders(<Harness />)
}

describe('EditContractorPaymentPresentation validation errors', () => {
  it('shows the directDepositNotAvailable translation when a Check contractor form submits with Direct Deposit', async () => {
    const user = userEvent.setup()

    const Harness = () => {
      const formMethods = useForm<EditContractorPaymentFormValues>({
        resolver: zodResolver(createEditContractorPaymentFormSchema()),
        defaultValues: {
          wageType: 'Fixed',
          paymentMethod: 'Check',
          contractorUuid: 'contractor-check',
          contractorPaymentMethod: 'Check',
        },
      })

      return (
        <>
          <button
            type="button"
            onClick={() => {
              formMethods.setValue('paymentMethod', 'Direct Deposit')
            }}
          >
            Force Direct Deposit
          </button>
          <EditContractorPaymentPresentation
            isOpen
            onClose={vi.fn()}
            onSubmit={vi.fn()}
            formMethods={formMethods}
            allowedPaymentMethods={['Check', 'Direct Deposit']}
            contractorPaymentMethod="Check"
            dictionary={dictionary}
          />
        </>
      )
    }

    renderWithProviders(<Harness />)

    await user.click(await screen.findByRole('button', { name: 'Force Direct Deposit' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))

    await waitFor(() => {
      expect(
        screen.getByText(
          'Direct Deposit is not available for contractors set up for Check payments',
        ),
      ).toBeInTheDocument()
    })
  })
})

describe('EditContractorPaymentPresentation allowedPaymentMethods', () => {
  it('hides the payment method picker when only one payment method is allowed', async () => {
    const Harness = () => {
      const formMethods = useForm<EditContractorPaymentFormValues>({
        defaultValues: {
          wageType: 'Hourly',
          paymentMethod: 'Historical Payment',
          contractorUuid: 'contractor-1',
        },
      })

      return (
        <EditContractorPaymentPresentation
          isOpen
          onClose={vi.fn()}
          onSubmit={vi.fn()}
          formMethods={formMethods}
          allowedPaymentMethods={['Historical Payment']}
          dictionary={dictionary}
        />
      )
    }

    renderWithProviders(<Harness />)

    await waitFor(() => {
      expect(screen.getByLabelText('Hours')).toBeInTheDocument()
    })
    expect(screen.queryByText('Payment Method')).toBeNull()
  })
})

describe('EditContractorPaymentPresentation hours pay hint initialization', () => {
  it('seeds the hint from an existing hours value on first render', async () => {
    renderPresentation({ hourlyRate: 25, hours: 10 })

    await waitFor(() => {
      expect(screen.getByText(content => content.includes('$250.00'))).toBeInTheDocument()
    })
  })

  it('defaults to zero hours when the initial value is undefined', async () => {
    renderPresentation({ hourlyRate: 25, hours: undefined })

    await waitFor(() => {
      expect(screen.getByText(content => content.includes('$0.00'))).toBeInTheDocument()
    })
    expect(screen.queryByText(content => content.includes('NaN'))).toBeNull()
  })

  it('defaults to zero hours when the initial value is NaN', async () => {
    renderPresentation({ hourlyRate: 25, hours: Number.NaN })

    await waitFor(() => {
      expect(screen.getByText(content => content.includes('$0.00'))).toBeInTheDocument()
    })
    expect(screen.queryByText(content => content.includes('NaN'))).toBeNull()
  })

  it('recomputes the hint as hours are typed into the input', async () => {
    const user = userEvent.setup()
    renderPresentation({ hourlyRate: 25, hours: undefined })

    await waitFor(() => {
      expect(screen.getByText(content => content.includes('$0.00'))).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText('Hours'), '20')

    await waitFor(() => {
      expect(screen.getByText(content => content.includes('$500.00'))).toBeInTheDocument()
    })
  })
})

describe('EditContractorPaymentPresentation empty amounts', () => {
  it('saves without a validation error after clearing hours, bonus, and reimbursement', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    const Harness = () => {
      const formMethods = useForm<EditContractorPaymentFormValues>({
        resolver: zodResolver(createEditContractorPaymentFormSchema()),
        defaultValues: {
          wageType: 'Hourly',
          paymentMethod: 'Check',
          contractorUuid: 'contractor-1',
          hours: 5,
          bonus: 10,
          reimbursement: 15,
        },
      })

      return (
        <EditContractorPaymentPresentation
          isOpen
          onClose={vi.fn()}
          onSubmit={onSubmit}
          formMethods={formMethods}
          allowedPaymentMethods={['Check']}
          dictionary={dictionary}
        />
      )
    }

    renderWithProviders(<Harness />)

    await user.clear(await screen.findByLabelText(/Hours/))
    await user.clear(screen.getByLabelText(/Bonus/))
    await user.clear(screen.getByLabelText(/Reimbursement/))
    await user.click(screen.getByRole('button', { name: 'Done' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(/expected number/)).toBeNull()
  })
})
