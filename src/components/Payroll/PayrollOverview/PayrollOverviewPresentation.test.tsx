import { expect, describe, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  type PayrollShow,
  OffCycleReasonType,
} from '@gusto/embedded-api/models/components/unprocessedpayroll'
import type { PayrollSubmissionBlockerType } from '@gusto/embedded-api/models/components/payrollsubmissionblockertype'
import { PayrollOverviewPresentation } from './PayrollOverviewPresentation'
import { PayrollOverviewStatus } from './PayrollOverviewTypes'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { getCellByColumnHeader } from '@/test-utils/tableQueries'
import { mockUseContainerBreakpoints } from '@/test/setup'

const mockPayrollData: PayrollShow = {
  payrollDeadline: new Date('2025-08-11'),
  checkDate: '2025-08-15',
  processed: false,
  processedDate: null,
  calculatedAt: new Date('2025-08-11T12:00:00Z'),
  uuid: 'payroll-uuid',
  payrollUuid: 'payroll-uuid',
  companyUuid: 'company-uuid',
  offCycle: false,
  external: false,
  payPeriod: {
    startDate: '2025-08-01',
    endDate: '2025-08-15',
    payScheduleUuid: 'schedule-uuid',
  },
  totals: {
    companyDebit: '10000.00',
    netPayDebit: '8000.00',
    taxDebit: '2000.00',
    reimbursementDebit: '0.00',
    childSupportDebit: '0.00',
    reimbursements: '0.00',
    netPay: '8000.00',
    grossPay: '10000.00',
    employeeBonuses: '0.00',
    employeeCommissions: '0.00',
    employeeCashTips: '0.00',
    employeePaycheckTips: '0.00',
    additionalEarnings: '0.00',
    ownersDraw: '0.00',
    checkAmount: '0.00',
    employerTaxes: '1000.00',
    employeeTaxes: '1000.00',
    benefits: '0.00',
    employeeBenefitsDeductions: '0.00',
    imputedPay: '0.00',
    deferredPayrollTaxes: '0.00',
    otherDeductions: '0.00',
  },
  companyTaxes: [],
  payrollTaxes: [],
  createdAt: new Date('2025-08-11T12:00:00Z'),
  submissionBlockers: [],
  processingRequest: {
    status: 'calculate_success',
    errors: [],
  },
  partnerOwnedDisbursement: false,
  employeeCompensations: [],
}

const mockPagination = {
  currentPage: 1,
  totalPages: 3,
  totalCount: 25,
  itemsPerPage: 10 as const,
  isFetching: false,
  handleFirstPage: vi.fn(),
  handlePreviousPage: vi.fn(),
  handleNextPage: vi.fn(),
  handleLastPage: vi.fn(),
  handleItemsPerPageChange: vi.fn(),
}

const mockFastAchBlocker: PayrollSubmissionBlockerType = {
  blockerType: 'fast_ach_threshold_exceeded',
  blockerName: 'Fast ACH Threshold Exceeded',
  status: 'unresolved',
  unblockOptions: [
    {
      unblockType: 'wire_in',
      checkDate: '2025-08-13',
    },
    {
      unblockType: 'move_to_four_day',
      checkDate: '2025-08-15',
    },
  ],
}

const defaultProps = {
  payrollData: mockPayrollData,
  taxes: {},
  status: PayrollOverviewStatus.Viewing,
  isProcessed: false,
  onEdit: vi.fn(),
  onSubmit: vi.fn(),
  onCancel: vi.fn(),
  onPayrollReceipt: vi.fn(),
  onPaystubDownload: vi.fn(),
}

describe('PayrollOverviewPresentation', () => {
  it.each([
    { layout: 'mobile', breakpoints: ['base'] },
    { layout: 'desktop', breakpoints: ['base', 'sm'] },
  ])(
    'names each paystub download and preserves its employee target on $layout',
    async ({ breakpoints }) => {
      mockUseContainerBreakpoints.mockReturnValue(breakpoints)
      const user = userEvent.setup()
      const onPaystubDownload = vi.fn()
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          isProcessed
          onPaystubDownload={onPaystubDownload}
          payrollData={{
            ...mockPayrollData,
            processed: true,
            employeeCompensations: [
              { employeeUuid: 'emp-1', firstName: 'Jordan', lastName: 'Avery' },
              { employeeUuid: 'emp-2', firstName: 'Sean', lastName: "O'Brien" },
            ],
          }}
        />,
      )

      const jordanDownload = await screen.findByRole('button', {
        name: 'Download paystub PDF for Jordan Avery',
      })
      const seanDownload = screen.getByRole('button', {
        name: "Download paystub PDF for Sean O'Brien",
      })
      expect(screen.getAllByRole('button', { name: /^Download paystub/ })).toHaveLength(2)
      await user.click(jordanDownload)
      await user.click(seanDownload)
      expect(onPaystubDownload.mock.calls).toEqual([['emp-1'], ['emp-2']])
    },
  )

  describe('off-cycle pay dates', () => {
    const dismissalPayroll: PayrollShow = {
      ...mockPayrollData,
      offCycle: true,
      offCycleReason: OffCycleReasonType.DismissedEmployee,
      processed: false,
      checkDate: '2026-10-28',
      payrollStatusMeta: {
        payrollLate: null,
        initialCheckDate: null,
        expectedCheckDate: '2026-11-02',
        expectedDebitTime: '2026-10-29T16:00:00-07:00',
      },
    }

    beforeEach(() => {
      mockUseContainerBreakpoints.mockReturnValue(['base'])
    })

    it('shows the expected pay date before submission', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} payrollData={dismissalPayroll} />,
      )

      expect(await screen.findByText('Nov 2, 2026')).toBeInTheDocument()
      expect(screen.getByText('Oct 29, 2026')).toBeInTheDocument()
    })

    it('preserves the stored pay date after processing', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          isProcessed
          payrollData={{ ...dismissalPayroll, processed: true }}
        />,
      )

      expect(await screen.findByText('Oct 28, 2026')).toBeInTheDocument()
    })
  })

  describe('base layout', () => {
    beforeEach(() => {
      mockUseContainerBreakpoints.mockReturnValue(['base'])
    })

    it('keeps the heading before enabled Edit and Submit actions in a shrink-safe row', async () => {
      const user = userEvent.setup()
      const onEdit = vi.fn()
      const onSubmit = vi.fn()

      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} onEdit={onEdit} onSubmit={onSubmit} />,
      )

      const heading = await screen.findByRole('heading', { level: 1, name: /Review payroll/i })
      const editButton = screen.getByRole('button', { name: /^Edit$/i })
      const submitButton = screen.getByRole('button', { name: /^Submit$/i })
      const actionGrid = editButton.parentElement

      expect(heading.compareDocumentPosition(editButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
      expect(submitButton.parentElement).toBe(actionGrid)
      expect(actionGrid?.style.getPropertyValue('--g-grid-template-columns-base')).toBe(
        'minmax(0, 1fr) minmax(0, 1fr)',
      )
      expect(editButton).toBeEnabled()
      expect(submitButton).toBeEnabled()

      await user.click(editButton)
      await user.click(submitButton)

      expect(onEdit).toHaveBeenCalledTimes(1)
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('keeps the lone Submit action full-width when editing is disabled', async () => {
      renderWithProviders(<PayrollOverviewPresentation {...defaultProps} canEdit={false} />)

      const submitButton = await screen.findByRole('button', { name: /^Submit$/i })
      const actionGrid = submitButton.parentElement

      expect(screen.queryByRole('button', { name: /^Edit$/i })).toBeNull()
      expect(actionGrid?.style.getPropertyValue('--g-grid-template-columns-base')).toBe('1fr')
    })

    it('keeps Submit visible and disabled while a blocker has no selected resolution', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[mockFastAchBlocker]}
          onUnblockOptionChange={vi.fn()}
        />,
      )

      expect(await screen.findByRole('button', { name: /^Submit$/i })).toBeDisabled()
    })

    it('keeps processed payroll actions stacked in a single-column grid', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} isProcessed={true} canCancel={true} />,
      )

      const receiptButton = await screen.findByRole('button', {
        name: /^View payroll receipt$/i,
      })
      const cancelButton = screen.getByRole('button', { name: /^Cancel payroll$/i })
      const actionGrid = receiptButton.parentElement

      expect(cancelButton.parentElement).toBe(actionGrid)
      expect(actionGrid?.style.getPropertyValue('--g-grid-template-columns-base')).toBe('1fr')
    })
  })

  it('renders without fast ACH blocker', async () => {
    renderWithProviders(<PayrollOverviewPresentation {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText(/Review payroll/i)).toBeInTheDocument()
    })
    expect(
      screen.queryByText(/You have exceeded the limit at which you can process 2-day payroll/i),
    ).not.toBeInTheDocument()
  })

  it('displays Regular payroll type in subtitle for regular payrolls', async () => {
    renderWithProviders(<PayrollOverviewPresentation {...defaultProps} />)

    await waitFor(() => {
      expect(screen.getByText(/Regular payroll for/)).toBeInTheDocument()
    })
  })

  it('displays the off-cycle reason in subtitle when off-cycle with a reason', async () => {
    const offCyclePayroll: PayrollShow = {
      ...mockPayrollData,
      offCycle: true,
      offCycleReason: OffCycleReasonType.Bonus,
    }

    renderWithProviders(
      <PayrollOverviewPresentation {...defaultProps} payrollData={offCyclePayroll} />,
    )

    await waitFor(() => {
      expect(screen.getByText(/Bonus payroll for/)).toBeInTheDocument()
    })
  })

  it('displays Off-Cycle in subtitle when off-cycle without a reason', async () => {
    const offCyclePayroll = {
      ...mockPayrollData,
      offCycle: true,
    }

    renderWithProviders(
      <PayrollOverviewPresentation {...defaultProps} payrollData={offCyclePayroll} />,
    )

    await waitFor(() => {
      expect(screen.getByText(/Off-Cycle payroll for/)).toBeInTheDocument()
    })
  })

  it('renders banner with error status when fast ACH blocker exists', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(
        screen.getByText(/You have exceeded the limit at which you can process 2-day payroll/i),
      ).toBeInTheDocument()
    })
    expect(
      screen.getByText(/Payroll can still be funded by selecting one of the options below/i),
    ).toBeInTheDocument()
  })

  it('displays correct blocker title and description', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(
        screen.getByText(/You have exceeded the limit at which you can process 2-day payroll/i),
      ).toBeInTheDocument()
    })
    expect(
      screen.getByText(
        /The selected funding method will only be used for this cycle and will not apply to future payroll/i,
      ),
    ).toBeInTheDocument()
  })

  it('renders radio options from unblockOptions', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(/Wire funds/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Switch to 4-day direct deposit/i)).toBeInTheDocument()
  })

  it('shows wire option with "Fastest" badge', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(/Fastest/i)).toBeInTheDocument()
    })
  })

  it('displays employee pay dates from checkDate', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(/Employee pay date: Aug 13, 2025/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Employee pay date: Aug 15, 2025/i)).toBeInTheDocument()
  })

  it('submit button is disabled when blocker exists and no option selected', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /Submit/i })
      expect(submitButton).toBeDisabled()
    })
  })

  it('submit button is enabled when option is selected', async () => {
    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        selectedUnblockOptions={{ fast_ach_threshold_exceeded: 'wire_in' }}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /Submit/i })
      expect(submitButton).not.toBeDisabled()
    })
  })

  it('calls onUnblockOptionChange when radio selection changes', async () => {
    const user = userEvent.setup()
    const onUnblockOptionChange = vi.fn()

    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker]}
        onUnblockOptionChange={onUnblockOptionChange}
      />,
    )

    const wireOption = await waitFor(() => screen.getByRole('radio', { name: /Wire funds/i }))
    await user.click(wireOption)

    expect(onUnblockOptionChange).toHaveBeenCalledWith('fast_ach_threshold_exceeded', 'wire_in')
  })

  describe('with a single unblock option', () => {
    const fourDayOnlyBlocker: PayrollSubmissionBlockerType = {
      ...mockFastAchBlocker,
      unblockOptions: [{ unblockType: 'move_to_four_day', checkDate: '2025-08-15' }],
    }

    it('lays out the option without radios and holds Submit until the change is accepted', async () => {
      const user = userEvent.setup()
      const onUnblockOptionChange = vi.fn()
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[fourDayOnlyBlocker]}
          onUnblockOptionChange={onUnblockOptionChange}
        />,
      )

      expect(await screen.findByText('Switch to 4-day direct deposit')).toBeInTheDocument()
      expect(screen.queryByRole('radio')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Submit$/i })).toBeDisabled()

      await user.click(screen.getByRole('checkbox', { name: /accept this change/i }))

      expect(onUnblockOptionChange).toHaveBeenCalledWith(
        'fast_ach_threshold_exceeded',
        'move_to_four_day',
      )
    })

    it('enables Submit once the change is accepted, and clears the selection when unchecked', async () => {
      const user = userEvent.setup()
      const onUnblockOptionChange = vi.fn()
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[fourDayOnlyBlocker]}
          selectedUnblockOptions={{ fast_ach_threshold_exceeded: 'move_to_four_day' }}
          onUnblockOptionChange={onUnblockOptionChange}
        />,
      )

      const acceptCheckbox = await screen.findByRole('checkbox', { name: /accept this change/i })
      expect(acceptCheckbox).toBeChecked()
      expect(screen.getByRole('button', { name: /^Submit$/i })).not.toBeDisabled()

      await user.click(acceptCheckbox)

      expect(onUnblockOptionChange).toHaveBeenCalledWith('fast_ach_threshold_exceeded', '')
    })
  })

  it('renders multiple submission blockers simultaneously', async () => {
    const secondBlocker: PayrollSubmissionBlockerType = {
      blockerType: 'another_blocker_type',
      blockerName: 'Another Blocker',
      status: 'unresolved',
      unblockOptions: [
        {
          unblockType: 'option_a',
          checkDate: '2025-08-20',
        },
      ],
    }

    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        submissionBlockers={[mockFastAchBlocker, secondBlocker]}
        onUnblockOptionChange={vi.fn()}
      />,
    )

    await waitFor(() => {
      expect(
        screen.getByText(/You have exceeded the limit at which you can process 2-day payroll/i),
      ).toBeInTheDocument()
    })
    const anotherBlockerElements = screen.getAllByText('Another Blocker')
    expect(anotherBlockerElements.length).toBeGreaterThan(0)
  })

  it('submit button works normally when no blocker exists', async () => {
    renderWithProviders(<PayrollOverviewPresentation {...defaultProps} />)

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /Submit/i })
      expect(submitButton).not.toBeDisabled()
    })
  })

  describe('Payroll summary table', () => {
    it('displays default payroll summary when no option is selected', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[mockFastAchBlocker]}
          onUnblockOptionChange={vi.fn()}
        />,
      )

      await waitFor(() => {
        expect(screen.getByText(/Payroll Summary/i)).toBeInTheDocument()
      })
      expect(screen.getByText(/Debit amount/i)).toBeInTheDocument()
      expect(screen.getByText(/Debit account/i)).toBeInTheDocument()
      expect(screen.getByText(/Debit date/i)).toBeInTheDocument()
    })

    it('displays wire funds payroll summary when wire_in is selected', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[mockFastAchBlocker]}
          selectedUnblockOptions={{ fast_ach_threshold_exceeded: 'wire_in' }}
          onUnblockOptionChange={vi.fn()}
        />,
      )

      await waitFor(() => {
        expect(screen.getByText(/Payroll summary \(Wire funds\)/i)).toBeInTheDocument()
      })
      expect(screen.getByText(/Wire amount/i)).toBeInTheDocument()
      expect(screen.getByText(/Wire transfer deadline/i)).toBeInTheDocument()
      expect(screen.queryByText(/Debit account/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/Debit date/i)).not.toBeInTheDocument()
    })

    it('displays 4-day direct deposit payroll summary when move_to_four_day is selected', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[mockFastAchBlocker]}
          selectedUnblockOptions={{ fast_ach_threshold_exceeded: 'move_to_four_day' }}
          onUnblockOptionChange={vi.fn()}
        />,
      )

      await waitFor(() => {
        expect(screen.getByText(/Payroll summary \(4-day direct deposit\)/i)).toBeInTheDocument()
      })
      expect(screen.getByText(/Debit amount/i)).toBeInTheDocument()
      expect(screen.getByText(/Debit account/i)).toBeInTheDocument()
      expect(screen.getByText(/Debit date/i)).toBeInTheDocument()
    })

    it('displays correct employee pay date from unblock option for wire funds', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[mockFastAchBlocker]}
          selectedUnblockOptions={{ fast_ach_threshold_exceeded: 'wire_in' }}
          onUnblockOptionChange={vi.fn()}
        />,
      )

      await waitFor(() => {
        expect(screen.getByText(/Payroll summary \(Wire funds\)/i)).toBeInTheDocument()
      })
      const employeePayDateCells = screen.getAllByText(/Aug 13, 2025/i)
      expect(employeePayDateCells.length).toBeGreaterThan(0)
    })

    it('displays correct employee pay date from unblock option for 4-day direct deposit', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          submissionBlockers={[mockFastAchBlocker]}
          selectedUnblockOptions={{ fast_ach_threshold_exceeded: 'move_to_four_day' }}
          onUnblockOptionChange={vi.fn()}
        />,
      )

      await waitFor(() => {
        expect(screen.getByText(/Payroll summary \(4-day direct deposit\)/i)).toBeInTheDocument()
      })
      const employeePayDateCells = screen.getAllByText(/Aug 15, 2025/i)
      expect(employeePayDateCells.length).toBeGreaterThan(0)
    })
  })

  it('shows Skipped badge and employee names sourced from compensations', async () => {
    const payrollWithExcluded: PayrollShow = {
      ...mockPayrollData,
      employeeCompensations: [
        {
          employeeUuid: 'emp-1',
          firstName: 'Jane',
          lastName: 'Doe',
          excluded: true,
          fixedCompensations: [],
          hourlyCompensations: [],
          paidTimeOff: [],
          grossPay: '0',
          netPay: '0',
          checkAmount: '0',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
        {
          employeeUuid: 'emp-2',
          firstName: 'John',
          lastName: 'Smith',
          excluded: false,
          fixedCompensations: [],
          hourlyCompensations: [],
          paidTimeOff: [],
          grossPay: '5000',
          netPay: '4000',
          checkAmount: '4000',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
      ],
    }

    renderWithProviders(
      <PayrollOverviewPresentation {...defaultProps} payrollData={payrollWithExcluded} />,
    )

    await waitFor(() => {
      expect(screen.getByText('Skipped')).toBeInTheDocument()
    })
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText('John Smith')).toBeInTheDocument()
  })

  it('derives the compensation type column from employeeFlsaStatusByUuid, including for salaried employees with no hourlyCompensations', async () => {
    const user = userEvent.setup()
    const payrollWithFlsa: PayrollShow = {
      ...mockPayrollData,
      employeeCompensations: [
        {
          employeeUuid: 'emp-exempt',
          firstName: 'Patricia',
          lastName: 'Churchland',
          excluded: false,
          fixedCompensations: [{ name: 'Salary', amount: '2000.0' }],
          hourlyCompensations: [],
          paidTimeOff: [],
          grossPay: '2000',
          netPay: '1600',
          checkAmount: '1600',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
        {
          employeeUuid: 'emp-nonexempt',
          firstName: 'Isaiah',
          lastName: 'Berlin',
          excluded: false,
          fixedCompensations: [],
          hourlyCompensations: [{ name: 'Regular Hours', hours: '40.0', amount: '800.0' }],
          paidTimeOff: [],
          grossPay: '800',
          netPay: '640',
          checkAmount: '640',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
      ],
    }

    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        payrollData={payrollWithFlsa}
        employeeFlsaStatusByUuid={{
          'emp-exempt': 'Exempt',
          'emp-nonexempt': 'Nonexempt',
        }}
      />,
    )

    await user.click(await screen.findByRole('tab', { name: /Hours worked/i }))

    expect(await screen.findByText('Salaried / Exempt')).toBeInTheDocument()
    expect(screen.getByText('Hourly / Nonexempt')).toBeInTheDocument()
  })

  describe('unused hours column', () => {
    const payrollWithPayout: PayrollShow = {
      ...mockPayrollData,
      employeeCompensations: [
        {
          employeeUuid: 'emp-1',
          firstName: 'Jane',
          lastName: 'Doe',
          excluded: false,
          fixedCompensations: [],
          hourlyCompensations: [{ name: 'Regular Hours', hours: '32.0', amount: '640.0' }],
          paidTimeOff: [
            { name: 'Vacation Hours', hours: '8', finalPayoutUnusedHoursInput: '32.5' },
            { name: 'Sick Hours', hours: '0', finalPayoutUnusedHoursInput: '8' },
          ],
          grossPay: '1450',
          netPay: '1100',
          checkAmount: '1100',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
      ],
    }

    it('includes unused payout hours in dismissal totals while showing them separately', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          payrollData={{
            ...payrollWithPayout,
            offCycle: true,
            offCycleReason: OffCycleReasonType.DismissedEmployee,
          }}
        />,
      )

      await user.click(await screen.findByRole('tab', { name: /Hours worked/i }))

      const table = await screen.findByRole('grid', { name: 'Hours worked by employee' })
      const row = within(table).getByRole('row', { name: /Jane Doe/i })
      expect(getCellByColumnHeader(table, row, 'Paid time off')).toHaveTextContent(/^8$/)
      expect(getCellByColumnHeader(table, row, 'Unused hours')).toHaveTextContent(/^40\.5$/)
      expect(getCellByColumnHeader(table, row, 'Total hours')).toHaveTextContent(/^80\.5$/)
    })

    it('hides the unused hours column on non-dismissal payrolls', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} payrollData={payrollWithPayout} />,
      )

      await user.click(await screen.findByRole('tab', { name: /Hours worked/i }))

      const table = await screen.findByRole('grid', { name: 'Hours worked by employee' })
      expect(within(table).getByRole('columnheader', { name: 'Paid time off' })).toBeInTheDocument()
      expect(within(table).queryByRole('columnheader', { name: 'Unused hours' })).toBeNull()
      const row = within(table).getByRole('row', { name: /Jane Doe/i })
      expect(getCellByColumnHeader(table, row, 'Total hours')).toHaveTextContent(/^40$/)
    })
  })

  it('includes reimbursements in the employee take-home Payment total', async () => {
    const user = userEvent.setup()
    const payrollWithReimbursement: PayrollShow = {
      ...mockPayrollData,
      employeeCompensations: [
        {
          employeeUuid: 'emp-1',
          firstName: 'Jane',
          lastName: 'Doe',
          excluded: false,
          fixedCompensations: [],
          hourlyCompensations: [],
          paidTimeOff: [],
          reimbursements: [{ description: 'Travel', amount: '75.00' }],
          grossPay: '5000',
          netPay: '4000',
          checkAmount: '4000',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
      ],
    }

    renderWithProviders(
      <PayrollOverviewPresentation {...defaultProps} payrollData={payrollWithReimbursement} />,
    )

    await user.click(await screen.findByRole('tab', { name: /Employee take home/i }))

    expect(await screen.findByText('$4,075.00')).toBeInTheDocument()
  })

  it('renders a pagination control for the per-employee tables when pagination is provided', async () => {
    const payrollWithEmployees: PayrollShow = {
      ...mockPayrollData,
      employeeCompensations: [
        {
          employeeUuid: 'emp-1',
          firstName: 'Jane',
          lastName: 'Doe',
          excluded: false,
          fixedCompensations: [],
          hourlyCompensations: [],
          paidTimeOff: [],
          grossPay: '1000',
          netPay: '800',
          checkAmount: '800',
          paymentMethod: 'Direct Deposit',
          memo: null,
        },
      ],
    }

    renderWithProviders(
      <PayrollOverviewPresentation
        {...defaultProps}
        payrollData={payrollWithEmployees}
        pagination={mockPagination}
      />,
    )

    expect(await screen.findByTestId('pagination-control')).toBeInTheDocument()
  })

  describe('Cancelled status', () => {
    it('shows cancelled empty state', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} status={PayrollOverviewStatus.Cancelled} />,
      )

      expect(await screen.findByText(/This payroll has been cancelled/i)).toBeInTheDocument()
    })
  })

  describe('Cancel dialog content', () => {
    it('hides ACH deadline message for check-only payrolls', async () => {
      const user = userEvent.setup()
      const checkOnlyPayroll: PayrollShow = {
        ...mockPayrollData,
        // A check-only payroll has no direct-deposit debit.
        totals: { ...mockPayrollData.totals, netPayDebit: '0.00' },
        employeeCompensations: [
          {
            paymentMethod: 'Check',
            excluded: false,
            fixedCompensations: [],
            hourlyCompensations: [],
            paidTimeOff: [],
            employeeUuid: 'emp-1',
            firstName: 'Jane',
            lastName: 'Doe',
          },
        ],
      }

      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          payrollData={checkOnlyPayroll}
          isProcessed={true}
          canCancel={true}
        />,
      )

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Cancel payroll/i })).toBeInTheDocument()
      })

      await user.click(screen.getByRole('button', { name: /Cancel payroll/i }))

      await waitFor(() => {
        expect(screen.getByText(/Your changes will be saved/i)).toBeInTheDocument()
      })

      expect(screen.queryByText(/pay your employees on time/i)).not.toBeInTheDocument()
    })

    it('shows ACH deadline message for direct deposit payrolls', async () => {
      const user = userEvent.setup()
      const ddPayroll: PayrollShow = {
        ...mockPayrollData,
        employeeCompensations: [
          {
            paymentMethod: 'Direct Deposit',
            excluded: false,
            fixedCompensations: [],
            hourlyCompensations: [],
            paidTimeOff: [],
            employeeUuid: 'emp-1',
            firstName: 'Jane',
            lastName: 'Doe',
          },
        ],
      }

      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          payrollData={ddPayroll}
          isProcessed={true}
          canCancel={true}
        />,
      )

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Cancel payroll/i })).toBeInTheDocument()
      })

      await user.click(screen.getByRole('button', { name: /Cancel payroll/i }))

      await waitFor(() => {
        expect(screen.getByText(/pay your employees on time/i)).toBeInTheDocument()
      })
    })

    // The dialog previously led with "Any changes you have made to this payroll will be
    // saved.", which says nothing about what cancelling does -- it read as stray help text.
    // Legacy gws-flows opens with the run-it-again-later clause (SDK-1286).
    it('explains that the payroll can be run again later', async () => {
      const user = userEvent.setup()

      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} isProcessed={true} canCancel={true} />,
      )

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Cancel payroll/i })).toBeInTheDocument()
      })
      await user.click(screen.getByRole('button', { name: /Cancel payroll/i }))

      await waitFor(() => {
        expect(
          screen.getByText(/You may cancel this payroll and run it again later/i),
        ).toBeInTheDocument()
      })
    })

    // Only `time` was interpolated, so the deadline rendered with no date at all.
    it('includes the run-by date alongside the time in the deadline line', async () => {
      const user = userEvent.setup()
      const ddPayroll: PayrollShow = {
        ...mockPayrollData,
        employeeCompensations: [
          {
            paymentMethod: 'Direct Deposit',
            excluded: false,
            fixedCompensations: [],
            hourlyCompensations: [],
            paidTimeOff: [],
            employeeUuid: 'emp-1',
            firstName: 'Jane',
            lastName: 'Doe',
          },
        ],
      }

      renderWithProviders(
        <PayrollOverviewPresentation
          {...defaultProps}
          payrollData={ddPayroll}
          isProcessed={true}
          canCancel={true}
        />,
      )

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Cancel payroll/i })).toBeInTheDocument()
      })
      await user.click(screen.getByRole('button', { name: /Cancel payroll/i }))

      // "<time> on <date>", matching how PayrollHistory renders the same deadline.
      await waitFor(() => {
        expect(screen.getByText(/Run this payroll by .+ on \w{3}, \w{3} \d+/i)).toBeInTheDocument()
      })
    })
  })

  describe('Cancel button visibility', () => {
    it('hides cancel button when canCancel is false on processed payroll', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} isProcessed={true} canCancel={false} />,
      )

      await screen.findByRole('button', { name: /View payroll receipt/i })
      expect(screen.queryByRole('button', { name: /Cancel payroll/i })).not.toBeInTheDocument()
    })

    it('shows cancel button when canCancel is true on processed payroll', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} isProcessed={true} canCancel={true} />,
      )

      expect(await screen.findByRole('button', { name: /Cancel payroll/i })).toBeInTheDocument()
    })

    it('hides Edit and Submit buttons when payroll is processed', async () => {
      renderWithProviders(<PayrollOverviewPresentation {...defaultProps} isProcessed={true} />)

      await screen.findByRole('button', { name: /View payroll receipt/i })

      expect(screen.queryByRole('button', { name: /^Edit$/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Submit$/i })).not.toBeInTheDocument()
    })

    it('shows Edit and Submit buttons when payroll is not processed', async () => {
      renderWithProviders(<PayrollOverviewPresentation {...defaultProps} isProcessed={false} />)

      expect(await screen.findByRole('button', { name: /^Edit$/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Submit$/i })).toBeInTheDocument()
    })

    it('hides Edit but keeps Submit when canEdit is false on an unprocessed payroll', async () => {
      renderWithProviders(
        <PayrollOverviewPresentation {...defaultProps} isProcessed={false} canEdit={false} />,
      )

      expect(await screen.findByRole('button', { name: /^Submit$/i })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Edit$/i })).not.toBeInTheDocument()
    })
  })
})
