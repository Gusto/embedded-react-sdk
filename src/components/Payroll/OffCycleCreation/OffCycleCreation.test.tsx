import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { APIError } from '@gusto/embedded-api/models/errors/apierror'
import type { PayScheduleListItem } from '@gusto/embedded-api/models/components/payschedulelistitem'
import { createOffCyclePayPeriodDateFormSchema } from '../OffCyclePayPeriodDateForm/OffCyclePayPeriodDateFormTypes'
import { OffCycleCreation } from './OffCycleCreation'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { requireDefined } from '@/test-utils/assertions'

const mockCreateOffCyclePayroll = vi.fn()
const mockPreparePayroll = vi.fn()
let mockExtraEmployeeCount = 0
let mockPaySchedules: PayScheduleListItem[] = []

vi.mock('@gusto/embedded-api/react-query/paySchedulesGetAll', () => ({
  usePaySchedulesGetAllSuspense: () => ({
    data: { payScheduleShowResponse: mockPaySchedules },
  }),
}))

let mockBlockers: Array<{ key: string; message?: string }> = []

vi.mock('@gusto/embedded-api/react-query/employeesList', () => ({
  useEmployeesListSuspense: () => ({
    data: {
      showEmployees: [
        {
          uuid: 'emp-1',
          firstName: 'John',
          lastName: 'Smith',
          department: 'Sales',
          jobs: [{ primary: true, title: 'Sales Manager' }],
        },
        {
          uuid: 'emp-2',
          firstName: 'Jane',
          lastName: 'Doe',
          department: 'Engineering',
          jobs: [
            { primary: false, title: 'Account Manager' },
            { primary: true, title: 'Engineering Lead' },
          ],
        },
        { uuid: 'emp-3', firstName: 'Alice', lastName: 'Smith', department: 'Marketing' },
        {
          uuid: 'emp-4',
          firstName: 'Bob',
          lastName: 'Adams',
          department: 'Engineering',
          jobs: [{ primary: true, title: null }],
        },
        ...Array.from({ length: mockExtraEmployeeCount }, (_, index) => ({
          uuid: `extra-${index + 1}`,
          firstName: 'Extra',
          lastName: `Zed${String(index + 1).padStart(3, '0')}`,
          department: 'Operations',
        })),
      ],
    },
    isLoading: false,
  }),
}))

vi.mock('@gusto/embedded-api/react-query/payrollsCreateOffCycle', () => ({
  usePayrollsCreateOffCycleMutation: () => ({
    mutateAsync: mockCreateOffCyclePayroll,
    isPending: false,
  }),
}))

vi.mock('@gusto/embedded-api/react-query/payrollsPrepare', () => ({
  usePayrollsPrepareMutation: () => ({
    mutateAsync: mockPreparePayroll,
    isPending: false,
  }),
}))

vi.mock('@gusto/embedded-api/react-query/payrollsGetBlockers', () => ({
  usePayrollsGetBlockersSuspense: () => ({
    data: { payrollBlockers: mockBlockers },
  }),
}))

vi.mock('@/hooks/useCompanyPaymentSpeed', () => ({
  useCompanyPaymentSpeed: () => ({
    paymentSpeed: undefined,
    paymentSpeedDays: 2,
  }),
}))

const defaultProps = {
  companyId: 'company-123',
  onEvent: vi.fn(),
}

// Wed Dec 2 2026: the Dec 15 2026 payment date these tests submit clears the 2 business day ACH lead time.
const EARLY_DECEMBER_TODAY = new Date('2026-12-02T12:00:00-08:00')

function renderComponent(props = {}) {
  return renderWithProviders(<OffCycleCreation {...defaultProps} {...props} />)
}

describe('OffCycleCreation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockBlockers = []
    mockExtraEmployeeCount = 0
    mockPaySchedules = [{ uuid: 'weekly', version: 'v1', active: true, frequency: 'Every week' }]

    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
    Object.defineProperty(HTMLDialogElement.prototype, 'open', {
      get: vi.fn(() => false),
      set: vi.fn(),
      configurable: true,
    })
  })

  describe('rendering', () => {
    it('renders the page title and description', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /new off-cycle payroll/i })).toBeInTheDocument()
      })

      expect(
        screen.getByText(/configure your off-cycle payroll details below/i),
      ).toBeInTheDocument()
    })

    it('renders the reason selection radio group', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText('Reason')).toBeInTheDocument()
      })

      expect(screen.getByText('Bonus')).toBeInTheDocument()
      expect(screen.getByText('Correction payment')).toBeInTheDocument()
    })

    it('applies custom className', async () => {
      const { container } = renderComponent({ className: 'custom-class' })

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /new off-cycle payroll/i })).toBeInTheDocument()
      })

      expect(container.querySelector('.custom-class')).toBeInTheDocument()
    })

    it('renders the pay period date fields', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('group', { name: 'Start date' })).toBeInTheDocument()
      })

      expect(screen.getByRole('group', { name: 'End date' })).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'Payment date' })).toBeInTheDocument()
    })

    it('renders the check-only payroll checkbox', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('checkbox', { name: /check-only payroll/i })).toBeInTheDocument()
      })

      expect(screen.getByRole('checkbox', { name: /check-only payroll/i })).not.toBeChecked()
    })

    it('renders the continue button', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument()
      })
    })
  })

  // The payment date carried no minDate, so the ACH lead-time rule existed only as a
  // submit-time error while legacy gws-flows disables invalid dates in the picker
  // (SDK-1274). System time is pinned because the bound is derived from today.
  describe('payment date minimum', () => {
    // Wed Sep 2 2026 + 2 business days (the mocked paymentSpeedDays) = Fri Sep 4 2026.
    const TODAY = new Date('2026-09-02T12:00:00-07:00')

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      vi.setSystemTime(TODAY)
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    const openPaymentDateCalendar = async (user: ReturnType<typeof userEvent.setup>) => {
      const group = await waitFor(() => screen.getByRole('group', { name: 'Payment date' }))
      await user.click(within(group).getByRole('button'))
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument()
      })
      return screen.getAllByRole('gridcell')
    }

    const cellFor = (cells: HTMLElement[], day: string) =>
      cells.find(cell => cell.textContent.trim() === day)

    const typeDate = async (
      user: ReturnType<typeof userEvent.setup>,
      groupName: string,
      [month, day, year]: [string, string, string],
    ) => {
      const group = screen.getByRole('group', { name: groupName })
      await user.type(within(group).getByRole('spinbutton', { name: /month/i }), month)
      await user.type(within(group).getByRole('spinbutton', { name: /day/i }), day)
      await user.type(within(group).getByRole('spinbutton', { name: /year/i }), year)
    }

    it('disables dates before the ACH lead time', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const cells = await openPaymentDateCalendar(user)

      expect(cellFor(cells, '3')).toHaveAttribute('aria-disabled', 'true')
      expect(cellFor(cells, '4')).not.toHaveAttribute('aria-disabled')
    })

    it('relaxes the minimum to today when check-only is selected', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const checkOnly = await waitFor(() =>
        screen.getByRole('checkbox', { name: /check-only payroll/i }),
      )
      await user.click(checkOnly)

      const cells = await openPaymentDateCalendar(user)

      // Today becomes selectable; the day before it stays out of range.
      expect(cellFor(cells, '2')).not.toHaveAttribute('aria-disabled')
      expect(cellFor(cells, '1')).toHaveAttribute('aria-disabled', 'true')
    })

    it('disables a bank holiday and offers the next business day', async () => {
      vi.setSystemTime(new Date('2026-11-24T10:00:00-08:00'))
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const cells = await openPaymentDateCalendar(user)

      expect(cellFor(cells, '26')).toHaveAttribute('aria-disabled', 'true')
      expect(cellFor(cells, '27')).not.toHaveAttribute('aria-disabled')
    })

    it('does not submit a payment date that falls on a bank holiday', async () => {
      vi.setSystemTime(new Date('2026-11-24T10:00:00-08:00'))
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const includeAll = await waitFor(() =>
        screen.getByRole('switch', { name: /include all employees/i }),
      )
      await user.click(includeAll)

      await typeDate(user, 'Start date', ['11', '09', '2026'])
      await typeDate(user, 'End date', ['11', '22', '2026'])
      await typeDate(user, 'Payment date', ['11', '26', '2026'])

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(
          screen.getByText(
            'Payment date must be at least 2 business days from today for direct deposit',
          ),
        ).toBeInTheDocument()
      })
      expect(mockCreateOffCyclePayroll).not.toHaveBeenCalled()
    })

    it('disables weekends and bank holidays for a check-only payroll', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const checkOnly = await waitFor(() =>
        screen.getByRole('checkbox', { name: /check-only payroll/i }),
      )
      await user.click(checkOnly)

      const cells = await openPaymentDateCalendar(user)

      // Sat Sep 5, Labor Day Mon Sep 7, then Tue Sep 8.
      expect(cellFor(cells, '5')).toHaveAttribute('aria-disabled', 'true')
      expect(cellFor(cells, '7')).toHaveAttribute('aria-disabled', 'true')
      expect(cellFor(cells, '8')).not.toHaveAttribute('aria-disabled')
    })

    it('disables weekends and bank holidays for a direct deposit payroll', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const cells = await openPaymentDateCalendar(user)

      // Sat Sep 5, Labor Day Mon Sep 7, then Tue Sep 8.
      expect(cellFor(cells, '5')).toHaveAttribute('aria-disabled', 'true')
      expect(cellFor(cells, '7')).toHaveAttribute('aria-disabled', 'true')
      expect(cellFor(cells, '8')).not.toHaveAttribute('aria-disabled')
    })

    it('does not submit a typed direct deposit payment date that falls on a weekend', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const includeAll = await waitFor(() =>
        screen.getByRole('switch', { name: /include all employees/i }),
      )
      await user.click(includeAll)

      await typeDate(user, 'Start date', ['08', '17', '2026'])
      await typeDate(user, 'End date', ['08', '30', '2026'])
      await typeDate(user, 'Payment date', ['09', '05', '2026'])

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(
          screen.getByText("Payment date can't be on a weekend or bank holiday"),
        ).toBeInTheDocument()
      })
      expect(mockCreateOffCyclePayroll).not.toHaveBeenCalled()
    })

    it('does not submit a typed check-only payment date that falls on a bank holiday', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const includeAll = await waitFor(() =>
        screen.getByRole('switch', { name: /include all employees/i }),
      )
      await user.click(includeAll)
      await user.click(screen.getByRole('checkbox', { name: /check-only payroll/i }))

      await typeDate(user, 'Start date', ['08', '17', '2026'])
      await typeDate(user, 'End date', ['08', '30', '2026'])
      await typeDate(user, 'Payment date', ['09', '07', '2026'])

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(
          screen.getByText("Payment date can't be on a weekend or bank holiday"),
        ).toBeInTheDocument()
      })
      expect(mockCreateOffCyclePayroll).not.toHaveBeenCalled()
    })

    it('clears the ACH lead time error when check-only is turned on', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      const checkOnly = await waitFor(() =>
        screen.getByRole('checkbox', { name: /check-only payroll/i }),
      )
      await typeDate(user, 'Payment date', ['09', '03', '2026'])
      await user.click(screen.getByRole('button', { name: /continue/i }))

      const leadTimeError =
        'Payment date must be at least 2 business days from today for direct deposit'
      await waitFor(() => {
        expect(screen.getByText(leadTimeError)).toBeInTheDocument()
      })

      await user.click(checkOnly)

      await waitFor(() => {
        expect(screen.queryByText(leadTimeError)).toBeNull()
      })
    })
  })

  describe('payrollType initialization', () => {
    it('defaults to bonus reason when no payrollType is provided', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByLabelText('Bonus')).toBeChecked()
      })
    })

    it('initializes with correction reason when payrollType is correction', async () => {
      renderComponent({ payrollType: 'correction' })

      await waitFor(() => {
        expect(screen.getByLabelText('Correction payment')).toBeChecked()
      })

      expect(screen.getByLabelText('Bonus')).not.toBeChecked()
    })
  })

  describe('reason selection', () => {
    it('allows selecting a reason', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText('Bonus')).toBeInTheDocument()
      })

      const bonusRadio = screen.getByLabelText('Bonus')
      await user.click(bonusRadio)

      expect(bonusRadio).toBeChecked()
    })

    it('allows changing selection between reasons', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText('Bonus')).toBeInTheDocument()
      })

      const bonusRadio = screen.getByLabelText('Bonus')
      const correctionRadio = screen.getByLabelText('Correction payment')

      await user.click(bonusRadio)
      expect(bonusRadio).toBeChecked()

      await user.click(correctionRadio)
      expect(correctionRadio).toBeChecked()
      expect(bonusRadio).not.toBeChecked()
    })
  })

  describe('check-only payroll toggle', () => {
    it('keeps start and end date fields visible when check-only is selected', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('group', { name: 'Start date' })).toBeInTheDocument()
      })

      const checkOnlyCheckbox = screen.getByRole('checkbox', { name: /check-only payroll/i })
      await user.click(checkOnlyCheckbox)

      expect(screen.getByRole('group', { name: 'Start date' })).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'End date' })).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'Payment date' })).toBeInTheDocument()
    })
  })

  describe('form validation', () => {
    it('shows validation errors when submitting without required dates', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument()
      })

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(screen.getByText(/start date is required/i)).toBeInTheDocument()
      })
    })

    it('shows date validation errors when submitting check-only without dates', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('checkbox', { name: /check-only payroll/i })).toBeInTheDocument()
      })

      const checkOnlyCheckbox = screen.getByRole('checkbox', { name: /check-only payroll/i })
      await user.click(checkOnlyCheckbox)

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(screen.getByText(/start date is required/i)).toBeInTheDocument()
      })
      expect(screen.getByText(/payment date is required/i)).toBeInTheDocument()
    })

    it('validates that check-only payrolls cannot have a past payment date (schema)', () => {
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const pastDate = new Date('2020-01-01')
      const schema = createOffCyclePayPeriodDateFormSchema((key: string) => key, today)

      const result = schema.safeParse({
        isCheckOnly: true,
        startDate: null,
        endDate: null,
        checkDate: pastDate,
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        const checkDateErrors = result.error.issues.filter(issue =>
          issue.path.includes('checkDate'),
        )
        expect(checkDateErrors.length).toBeGreaterThan(0)
      }
    })

    // Legacy allows a future pay-period start date for both Bonus and Correction (SDK-1275) --
    // the schema no longer takes a payrollType to branch on, so this covers both.
    it('allows a future start date (schema)', () => {
      const today = new Date(2026, 8, 2)
      const futureDate = new Date(2026, 9, 2)

      const schema = createOffCyclePayPeriodDateFormSchema((key: string) => key, today)

      const result = schema.safeParse({
        isCheckOnly: false,
        startDate: futureDate,
        endDate: futureDate,
        checkDate: futureDate,
      })

      expect(result.success).toBe(true)
    })

    it('does not emit an event when form has validation errors', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument()
      })

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(screen.getByText(/start date is required/i)).toBeInTheDocument()
      })

      expect(defaultProps.onEvent).not.toHaveBeenCalled()
    })
  })

  describe('employee selection', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('sorts employee dropdown options alphabetically by last name, then first name', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })

      const combobox = screen.getByRole('combobox')
      await user.click(combobox)

      await waitFor(() => {
        expect(screen.getByRole('listbox')).toBeInTheDocument()
      })

      const options = screen.getAllByRole('option')
      const optionLabels = options.map(option => option.firstElementChild?.textContent)

      expect(optionLabels).toEqual(['Bob Adams', 'Jane Doe', 'Alice Smith', 'John Smith'])
    })

    it("shows the employee's primary job title as the option description", async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })

      await user.click(screen.getByRole('combobox'))

      await waitFor(() => {
        expect(screen.getByRole('listbox')).toBeInTheDocument()
      })

      expect(screen.getByText('Sales Manager')).toBeInTheDocument()
      expect(screen.getByText('Engineering Lead')).toBeInTheDocument()
      expect(screen.queryByText('Account Manager')).not.toBeInTheDocument()
    })

    it('omits the description when the employee has no job or the primary job has no title', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })

      await user.click(screen.getByRole('combobox'))

      await waitFor(() => {
        expect(screen.getByRole('listbox')).toBeInTheDocument()
      })

      const aliceOption = screen.getByRole('option', { name: 'Alice Smith' })
      const bobOption = screen.getByRole('option', { name: 'Bob Adams' })

      expect(aliceOption.firstElementChild?.textContent).toBe(aliceOption.textContent)
      expect(bobOption.firstElementChild?.textContent).toBe(bobOption.textContent)
    })

    it('renders the include all employees switch defaulted to off with picker visible', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('switch', { name: /include all employees/i })).toBeInTheDocument()
      })

      expect(screen.getByRole('switch', { name: /include all employees/i })).not.toBeChecked()
      expect(screen.getByRole('combobox')).toBeInTheDocument()
    })

    it('hides the employee picker when include all is toggled on', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('switch', { name: /include all employees/i })).toBeInTheDocument()
      })

      expect(screen.getByRole('combobox')).toBeInTheDocument()

      await user.click(screen.getByRole('switch', { name: /include all employees/i }))

      await waitFor(() => {
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      })
    })

    it('shows the employee picker when include all is toggled back off', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('switch', { name: /include all employees/i })).toBeInTheDocument()
      })

      const toggle = screen.getByRole('switch', { name: /include all employees/i })

      await user.click(toggle)
      await waitFor(() => {
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      })

      await user.click(toggle)
      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })
    })

    it.each(['bonus', 'correction'])(
      'submits the weekly frequency for %s with all employees',
      async payrollType => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
        vi.setSystemTime(EARLY_DECEMBER_TODAY)
        mockCreateOffCyclePayroll.mockResolvedValueOnce({
          payrollUnprocessed: { payrollUuid: 'new-payroll-uuid' },
        })

        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
        renderComponent({ payrollType })

        await waitFor(() => {
          expect(screen.getByRole('switch', { name: /include all employees/i })).toBeInTheDocument()
        })

        await user.click(screen.getByRole('switch', { name: /include all employees/i }))

        const startDateGroup = screen.getByRole('group', { name: 'Start date' })
        await user.type(within(startDateGroup).getByRole('spinbutton', { name: /month/i }), '12')
        await user.type(within(startDateGroup).getByRole('spinbutton', { name: /day/i }), '01')
        await user.type(within(startDateGroup).getByRole('spinbutton', { name: /year/i }), '2026')

        const endDateGroup = screen.getByRole('group', { name: 'End date' })
        await user.type(within(endDateGroup).getByRole('spinbutton', { name: /month/i }), '12')
        await user.type(within(endDateGroup).getByRole('spinbutton', { name: /day/i }), '14')
        await user.type(within(endDateGroup).getByRole('spinbutton', { name: /year/i }), '2026')

        const paymentDateGroup = screen.getByRole('group', { name: 'Payment date' })
        await user.type(within(paymentDateGroup).getByRole('spinbutton', { name: /month/i }), '12')
        await user.type(within(paymentDateGroup).getByRole('spinbutton', { name: /day/i }), '15')
        await user.type(within(paymentDateGroup).getByRole('spinbutton', { name: /year/i }), '2026')

        await user.click(screen.getByRole('button', { name: /continue/i }))

        await waitFor(() => {
          expect(mockCreateOffCyclePayroll).toHaveBeenCalled()
        })

        expect(mockCreateOffCyclePayroll).toHaveBeenCalledWith({
          request: {
            companyId: defaultProps.companyId,
            requestBody: expect.objectContaining({
              employeeUuids: ['emp-4', 'emp-2', 'emp-3', 'emp-1'],
              withholdingPayPeriod: 'Every week',
              fixedWithholdingRate: payrollType === 'bonus',
            }),
          },
        })
      },
    )

    describe('employee batching', () => {
      beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true })
        vi.setSystemTime(new Date('2026-12-01T20:00:00Z'))
      })

      const submitWithAllEmployees = async (user: ReturnType<typeof userEvent.setup>) => {
        await waitFor(() => {
          expect(screen.getByRole('switch', { name: /include all employees/i })).toBeInTheDocument()
        })
        await user.click(screen.getByRole('switch', { name: /include all employees/i }))

        const typeDate = async (groupName: string, month: string, day: string, year: string) => {
          const group = screen.getByRole('group', { name: groupName })
          await user.type(within(group).getByRole('spinbutton', { name: /month/i }), month)
          await user.type(within(group).getByRole('spinbutton', { name: /day/i }), day)
          await user.type(within(group).getByRole('spinbutton', { name: /year/i }), year)
        }
        await typeDate('Start date', '12', '01', '2026')
        await typeDate('End date', '12', '14', '2026')
        await typeDate('Payment date', '12', '15', '2026')

        await user.click(screen.getByRole('button', { name: /continue/i }))
      }

      const preparedRosters = () =>
        mockPreparePayroll.mock.calls.map(
          ([{ request }]) => request.requestBody.employeeUuids as string[],
        )

      beforeEach(() => {
        mockCreateOffCyclePayroll.mockResolvedValue({
          payrollUnprocessed: { payrollUuid: 'new-payroll-uuid' },
        })
        mockPreparePayroll.mockResolvedValue({})
      })

      it.each([
        { employeeCount: 25, prepareSizes: [] },
        { employeeCount: 26, prepareSizes: [1] },
        { employeeCount: 100, prepareSizes: [25, 25, 25] },
      ])(
        'creates with at most 25 employees and prepares the rest in batches for $employeeCount employees',
        async ({ employeeCount, prepareSizes }) => {
          mockExtraEmployeeCount = employeeCount - 4
          const onEvent = vi.fn()
          const user = userEvent.setup()
          renderComponent({ onEvent })

          await submitWithAllEmployees(user)

          await waitFor(() => {
            expect(onEvent).toHaveBeenCalledWith('offCycle/created', {
              payrollUuid: 'new-payroll-uuid',
            })
          })

          expect(mockCreateOffCyclePayroll).toHaveBeenCalledTimes(1)
          const createdUuids = requireDefined(mockCreateOffCyclePayroll.mock.calls[0])[0].request
            .requestBody.employeeUuids as string[]
          const rosters = preparedRosters()
          expect(createdUuids).toHaveLength(Math.min(employeeCount, 25))
          expect(rosters.map(roster => roster.length)).toEqual(prepareSizes)
          expect(new Set([...createdUuids, ...rosters.flat()]).size).toBe(employeeCount)
          expect(mockPreparePayroll.mock.calls.map(([{ request }]) => request.payrollId)).toEqual(
            prepareSizes.map(() => 'new-payroll-uuid'),
          )
        },
      )

      it('retries only the unprepared batches without creating a second payroll', async () => {
        mockExtraEmployeeCount = 71
        mockPreparePayroll.mockResolvedValueOnce({}).mockRejectedValueOnce(
          new APIError('batch failed', {
            response: new Response('', { status: 500 }),
            request: new Request('https://api.gusto.com/v1/test'),
            body: '',
          }),
        )
        const onEvent = vi.fn()
        const user = userEvent.setup()
        renderComponent({ onEvent })

        await submitWithAllEmployees(user)

        await waitFor(() => {
          expect(mockPreparePayroll).toHaveBeenCalledTimes(2)
        })
        expect(onEvent).not.toHaveBeenCalledWith('offCycle/created', expect.anything())

        await user.click(screen.getByRole('button', { name: /continue/i }))

        await waitFor(() => {
          expect(onEvent).toHaveBeenCalledWith('offCycle/created', {
            payrollUuid: 'new-payroll-uuid',
          })
        })
        expect(mockCreateOffCyclePayroll).toHaveBeenCalledTimes(1)
        const rosters = preparedRosters()
        expect(rosters.map(roster => roster.length)).toEqual([25, 25, 25])
        expect(rosters[2]).toEqual(rosters[1])
      })

      it('creates a new payroll when the form is edited after a failed prepare batch', async () => {
        mockExtraEmployeeCount = 71
        mockCreateOffCyclePayroll
          .mockResolvedValueOnce({ payrollUnprocessed: { payrollUuid: 'first-payroll-uuid' } })
          .mockResolvedValueOnce({ payrollUnprocessed: { payrollUuid: 'second-payroll-uuid' } })
        mockPreparePayroll.mockResolvedValueOnce({}).mockRejectedValueOnce(
          new APIError('batch failed', {
            response: new Response('', { status: 500 }),
            request: new Request('https://api.gusto.com/v1/test'),
            body: '',
          }),
        )
        const onEvent = vi.fn()
        const user = userEvent.setup()
        renderComponent({ onEvent })

        await submitWithAllEmployees(user)
        await waitFor(() => {
          expect(mockPreparePayroll).toHaveBeenCalledTimes(2)
        })

        const checkDateGroup = screen.getByRole('group', { name: 'Payment date' })
        await user.type(within(checkDateGroup).getByRole('spinbutton', { name: /day/i }), '18')
        await user.click(screen.getByRole('button', { name: /continue/i }))

        await waitFor(() => {
          expect(onEvent).toHaveBeenCalledWith('offCycle/created', {
            payrollUuid: 'second-payroll-uuid',
          })
        })
        expect(mockCreateOffCyclePayroll).toHaveBeenCalledTimes(2)
        expect(
          String(
            requireDefined(mockCreateOffCyclePayroll.mock.calls[1])[0].request.requestBody
              .checkDate,
          ),
        ).toBe('2026-12-18')
      })
    })

    it('shows validation error when submitting with no employees selected', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(screen.getByText(/at least one employee must be selected/i)).toBeInTheDocument()
      })
    })
  })

  describe('in a timezone ahead of UTC', () => {
    const originalTz = process.env.TZ

    beforeEach(() => {
      process.env.TZ = 'Asia/Kolkata'
      vi.useFakeTimers({ shouldAdvanceTime: true })
      vi.setSystemTime(EARLY_DECEMBER_TODAY)
    })

    afterEach(() => {
      vi.useRealTimers()
      process.env.TZ = originalTz
    })

    it('sends the picked calendar dates without shifting them a day earlier', async () => {
      mockCreateOffCyclePayroll.mockResolvedValueOnce({
        payrollUnprocessed: { payrollUuid: 'new-payroll-uuid' },
      })

      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('switch', { name: /include all employees/i })).toBeInTheDocument()
      })
      await user.click(screen.getByRole('switch', { name: /include all employees/i }))

      const typeDate = async (groupName: string, month: string, day: string, year: string) => {
        const group = screen.getByRole('group', { name: groupName })
        await user.type(within(group).getByRole('spinbutton', { name: /month/i }), month)
        await user.type(within(group).getByRole('spinbutton', { name: /day/i }), day)
        await user.type(within(group).getByRole('spinbutton', { name: /year/i }), year)
      }

      await typeDate('Start date', '12', '01', '2026')
      await typeDate('End date', '12', '14', '2026')
      await typeDate('Payment date', '12', '15', '2026')

      await user.click(screen.getByRole('button', { name: /continue/i }))

      await waitFor(() => {
        expect(mockCreateOffCyclePayroll).toHaveBeenCalled()
      })

      const { requestBody } = requireDefined(mockCreateOffCyclePayroll.mock.calls[0])[0].request
      expect({
        startDate: String(requestBody.startDate),
        endDate: String(requestBody.endDate),
        checkDate: String(requestBody.checkDate),
      }).toEqual({
        startDate: '2026-12-01',
        endDate: '2026-12-14',
        checkDate: '2026-12-15',
      })
    })
  })

  describe('tax withholding rates', () => {
    it('uses the first active schedule, skipping inactive schedules', async () => {
      mockPaySchedules = [
        { uuid: 'inactive', version: 'v1', active: false, frequency: 'Monthly' },
        { uuid: 'weekly', version: 'v1', active: true, frequency: 'Every week' },
        { uuid: 'monthly', version: 'v1', active: true, frequency: 'Monthly' },
      ]
      renderComponent()
      expect(await screen.findByText(/regular wages, paid every week/i)).toBeInTheDocument()
      expect(screen.getByText(/supplemental 22%/i)).toBeInTheDocument()
    })

    it.each([
      { schedules: [] },
      { schedules: [{ uuid: 'missing-frequency', version: 'v1', active: true }] },
    ])('falls back when an active frequency is unavailable: %j', async ({ schedules }) => {
      mockPaySchedules = schedules
      renderComponent()
      expect(await screen.findByText(/regular wages, paid every other week/i)).toBeInTheDocument()
    })

    it('renders the tax withholding rates table', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(screen.getByText('Regular hours, regular wages, and tips')).toBeInTheDocument()
      expect(screen.getByText('Supplemental wages, bonus wages, commission')).toBeInTheDocument()
      expect(screen.getByText('Reimbursements')).toBeInTheDocument()
      expect(screen.getByText(/standard tax tables for this pay frequency/i)).toBeInTheDocument()
      expect(screen.getByText(/aren't taxable wages/i)).toBeInTheDocument()
    })

    it('renders the off-cycle tax withholding disclaimer', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(
        screen.getByText(
          /off-cycle payrolls are meant to supplement the standard payroll schedule/i,
        ),
      ).toBeInTheDocument()
      expect(screen.getByText('and pay frequency,')).toBeInTheDocument()
    })

    it('opens the modal when Edit is clicked', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      await user.click(screen.getByRole('button', { name: /edit/i }))

      await waitFor(() => {
        expect(screen.getByText('Rate for regular wages and earnings')).toBeInTheDocument()
      })
    })

    it('preserves config values when modal Done is clicked without changes', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(screen.getByText(/regular wages, paid every week/i)).toBeInTheDocument()
      expect(screen.getByText(/supplemental 22%/i)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /edit/i }))

      await waitFor(() => {
        expect(screen.getByText('Rate for regular wages and earnings')).toBeInTheDocument()
      })

      const doneButton = screen.getByRole('button', { name: /done/i, hidden: true })
      await user.click(doneButton)

      await waitFor(() => {
        expect(screen.queryByText('Rate for regular wages and earnings')).not.toBeInTheDocument()
      })

      expect(screen.getByText(/regular wages, paid every week/i)).toBeInTheDocument()
      expect(screen.getByText(/supplemental 22%/i)).toBeInTheDocument()
    })

    it('does not change config when modal Cancel is clicked', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(screen.getByText(/regular wages, paid every week/i)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /edit/i }))

      await waitFor(() => {
        expect(screen.getByText('Rate for regular wages and earnings')).toBeInTheDocument()
      })

      const cancelButton = screen.getByRole('button', { name: /cancel/i, hidden: true })
      await user.click(cancelButton)

      await waitFor(() => {
        expect(screen.queryByText('Rate for regular wages and earnings')).not.toBeInTheDocument()
      })

      expect(screen.getByText(/regular wages, paid every week/i)).toBeInTheDocument()
    })

    it('shows supplemental tax rate text for bonus payroll by default', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(screen.getByText(/supplemental 22%/i)).toBeInTheDocument()
    })

    it('resets withholding rate when switching from bonus to correction', async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(screen.getByText(/supplemental 22%/i)).toBeInTheDocument()

      await user.click(screen.getByLabelText('Correction payment'))

      await waitFor(() => {
        expect(screen.queryByText(/supplemental 22%/i)).not.toBeInTheDocument()
      })
    })

    it('preserves an edited rate and frequency when schedules refetch', async () => {
      const user = userEvent.setup()
      const { rerender } = renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /tax withholding rates/i })).toBeInTheDocument()
      })

      expect(screen.getByText(/supplemental 22%/i)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: /edit/i }))

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /rate for supplemental wages/i, hidden: true }),
        ).toBeInTheDocument()
      })

      await user.selectOptions(
        within(screen.getByRole('dialog', { hidden: true })).getByRole('combobox', {
          hidden: true,
        }),
        'Monthly',
      )

      const regularRateRadio = screen.getByLabelText(/use rate for regular wages/i)
      await user.click(regularRateRadio)

      const doneButton = screen.getByRole('button', { name: /done/i, hidden: true })
      await user.click(doneButton)

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: /rate for supplemental wages/i, hidden: true }),
        ).not.toBeInTheDocument()
      })

      expect(screen.queryByText(/supplemental 22%/i)).not.toBeInTheDocument()
      mockPaySchedules = [{ uuid: 'weekly', version: 'v1', active: true, frequency: 'Quarterly' }]
      rerender(<OffCycleCreation {...defaultProps} />)
      expect(screen.getAllByText(/regular wages, paid monthly/i)).toHaveLength(2)
      expect(screen.queryByText(/supplemental 22%/i)).not.toBeInTheDocument()
    })
  })

  describe('payroll blockers', () => {
    it('surfaces the suspended blocker message and disables the continue button', async () => {
      mockBlockers = [{ key: 'suspended', message: 'Company is suspended and cannot run payroll.' }]

      renderComponent()

      await waitFor(() => {
        expect(screen.getByText('Company is suspended and cannot run payroll.')).toBeInTheDocument()
      })

      expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled()
    })

    it('leaves the continue button enabled when there are no blockers', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument()
      })

      expect(screen.getByRole('button', { name: /continue/i })).toBeEnabled()
    })

    it('does not render a view-blockers action for a single non-actionable blocker', async () => {
      mockBlockers = [{ key: 'suspended', message: 'Company is suspended and cannot run payroll.' }]

      renderComponent()

      await waitFor(() => {
        expect(screen.getByText('Company is suspended and cannot run payroll.')).toBeInTheDocument()
      })

      expect(screen.queryByRole('button', { name: /view blocker/i })).not.toBeInTheDocument()
    })

    it('emits offCycle/blockers/viewAll when the view-blockers action is activated for an actionable blocker', async () => {
      mockBlockers = [
        {
          key: 'pending_recovery_case',
          message: 'Company has an open recovery case that must be resolved.',
        },
      ]

      const user = userEvent.setup()
      renderComponent()

      const viewBlockers = await screen.findByRole('button', { name: /view blocker/i })
      await user.click(viewBlockers)

      expect(defaultProps.onEvent).toHaveBeenCalledWith('offCycle/blockers/viewAll')
    })
  })
})
