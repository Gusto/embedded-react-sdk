import { beforeEach, describe, expect, test, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Employee } from '@gusto/embedded-api/models/components/employee'
import type { PayrollEmployeeCompensationsType } from '@gusto/embedded-api/models/components/payrollemployeecompensationstype'
import { RFCDate } from '@gusto/embedded-api/types/rfcdate'
import { PayrollCategory } from '../payrollTypes'
import { PayrollEditEmployee } from './PayrollEditEmployee'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { componentEvents } from '@/shared/constants'
import { requireDefined } from '@/test-utils/assertions'

const mockEmployee: Employee = {
  uuid: 'test-employee-uuid',
  firstName: 'John',
  lastName: 'Doe',
  email: 'john.doe@example.com',
  companyUuid: 'test-company-uuid',
  managerUuid: null,
  version: 'test-version',
  currentEmploymentStatus: 'full_time',
  onboardingStatus: 'onboarding_completed',
  preferredFirstName: null,
  departmentUuid: 'test-department-uuid',
  employeeCode: 'JD001',
  paymentMethod: 'Direct Deposit',
  department: 'Engineering',
  terminated: false,
  twoPercentShareholder: false,
  onboarded: true,
  historical: false,
  hasSsn: true,
  onboardingDocumentsConfig: {
    uuid: null,
    i9Document: false,
  },
  jobs: [
    {
      uuid: 'test-job-uuid',
      version: 'test-version',
      employeeUuid: 'test-employee-uuid',
      currentCompensationUuid: 'test-compensation-uuid',
      paymentUnit: 'Hour',
      primary: true,
      twoPercentShareholder: false,
      stateWcCovered: null,
      stateWcClassCode: null,
      title: 'Software Engineer',
      compensations: [
        {
          uuid: 'test-compensation-uuid',
          employeeUuid: 'test-employee-uuid',
          version: 'test-version',
          paymentUnit: 'Hour',
          flsaStatus: 'Nonexempt',
          adjustForMinimumWage: false,
          minimumWages: [],
          jobUuid: 'test-job-uuid',
          effectiveDate: '2025-01-01',
          rate: '22.00',
        },
      ],
      rate: '22.00',
      hireDate: '2024-01-01',
    },
  ],
  eligiblePaidTimeOff: [],
  terminations: [],
  garnishments: [],
  dateOfBirth: '1990-01-01',
  ssn: '123-45-6789',
}

const mockEmployeeCompensation: PayrollEmployeeCompensationsType = {
  excluded: false,
  employeeUuid: 'test-employee-uuid',
  hourlyCompensations: [
    {
      name: 'Regular Hours',
      hours: '40.000',
      flsaStatus: 'Nonexempt',
      jobUuid: 'test-job-uuid',
      amount: '880.0',
      breakdowns: [
        {
          startDate: new RFCDate('2025-01-01'),
          endDate: new RFCDate('2025-01-15'),
          hours: '40.000',
        },
      ],
    },
  ],
  paidTimeOff: [
    {
      name: 'Vacation Hours',
      hours: '8.0',
    },
  ],
  grossPay: '880.00',
  fixedCompensations: [],
  paymentMethod: 'Direct Deposit',
  memo: null,
  version: 'v1',
  netPay: '767.99',
  checkAmount: '767.99',
}

vi.mock('@gusto/embedded-api/react-query/employeesGet', () => ({
  useEmployeesGetSuspense: () => ({
    data: { employeeShow: mockEmployee },
  }),
}))

vi.mock('@gusto/embedded-api/react-query/employeePaymentMethodsGetBankAccounts', () => ({
  useEmployeePaymentMethodsGetBankAccountsSuspense: () => ({
    data: { employeeBankAccounts: [] },
  }),
}))

const { mockMutateAsync, mockUsePayrollsGetSuspense, mockUsePreparedPayrollData } = vi.hoisted(
  () => ({
    mockMutateAsync: vi.fn().mockResolvedValue({ payrollPrepared: {} }),
    mockUsePayrollsGetSuspense: vi.fn(),
    mockUsePreparedPayrollData: vi.fn(),
  }),
)

vi.mock('@gusto/embedded-api/react-query/payrollsUpdate', () => ({
  usePayrollsUpdateMutation: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}))

vi.mock('@gusto/embedded-api/react-query/payrollsGet', () => ({
  usePayrollsGetSuspense: mockUsePayrollsGetSuspense,
}))

vi.mock('../RropPayrollEditEmployee/RropPayrollEditEmployee', () => ({
  RropPayrollEditEmployee: () => <div data-testid="regular-rate-of-pay-editor" />,
}))

vi.mock('../usePreparedPayrollData', () => ({
  usePreparedPayrollData: mockUsePreparedPayrollData,
}))

const defaultProps = {
  employeeId: 'test-employee-uuid',
  companyId: 'company-123',
  payrollId: 'payroll-uuid-1',
  onEvent: vi.fn(),
}

const legacyEditorOptions = { internalSettings: { legacyPayrollCompensation: true } }

describe('PayrollEditEmployee', () => {
  beforeEach(() => {
    mockMutateAsync.mockClear()
    // Regular (non-transition) payroll by default; individual tests override this to
    // exercise the transition-payroll path.
    mockUsePayrollsGetSuspense.mockReturnValue({ data: { payrollShow: {} } })
    mockUsePreparedPayrollData.mockReturnValue({
      preparedPayroll: {
        employeeCompensations: [mockEmployeeCompensation],
        fixedCompensationTypes: [],
        payPeriod: { startDate: '2025-01-01', endDate: '2025-01-15' },
      },
      paySchedule: undefined,
      isLoading: false,
    })
  })

  test('submits off-cycle arrays and strips a stale named reimbursement in the legacy editor', async () => {
    mockUsePreparedPayrollData.mockReturnValue({
      preparedPayroll: {
        offCycle: true,
        offCycleReason: 'Bonus',
        employeeCompensations: [
          {
            ...mockEmployeeCompensation,
            fixedCompensations: [
              { name: 'Reimbursement', amount: '999', jobUuid: 'test-job-uuid' },
            ],
            reimbursements: [
              { uuid: 'reimb-1', description: 'Travel', amount: '75.50', recurring: false },
            ],
          },
        ],
        fixedCompensationTypes: [],
        payPeriod: { startDate: '2025-01-01', endDate: '2025-01-15' },
      },
      paySchedule: undefined,
      isLoading: false,
    })
    const user = userEvent.setup()
    renderWithProviders(<PayrollEditEmployee {...defaultProps} />, legacyEditorOptions)
    expect(await screen.findByText('$75.50')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1)
    })
    expect(mockMutateAsync).toHaveBeenCalledWith({
      request: expect.objectContaining({
        payrollUpdate: {
          employeeCompensations: [
            expect.objectContaining({
              fixedCompensations: [],
              reimbursements: [{ uuid: 'reimb-1', description: 'Travel', amount: '75.50' }],
            }),
          ],
        },
      }),
    })
  })

  test('renders the regular-rate-of-pay editor by default', () => {
    renderWithProviders(<PayrollEditEmployee {...defaultProps} />)

    expect(screen.getByTestId('regular-rate-of-pay-editor')).toBeInTheDocument()
  })

  test('shows the already-submitted state with a way back when the payroll is submitted', async () => {
    const user = userEvent.setup()
    const onEvent = vi.fn()
    mockUsePreparedPayrollData.mockReturnValue({
      preparedPayroll: undefined,
      paySchedule: undefined,
      isLoading: false,
      isPayrollAlreadySubmitted: true,
    })
    renderWithProviders(
      <PayrollEditEmployee {...defaultProps} onEvent={onEvent} />,
      legacyEditorOptions,
    )

    expect(await screen.findByText('This payroll has already been submitted')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back to payroll' }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.RUN_PAYROLL_EMPLOYEE_CANCELLED)
  })

  test('applies custom className', async () => {
    const { container } = renderWithProviders(
      <PayrollEditEmployee {...defaultProps} className="custom-class" />,
      legacyEditorOptions,
    )

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    })

    expect(container.querySelector('.custom-class')).toBeInTheDocument()
  })

  test('omits breakdowns from the update payload when the prepared compensation includes them', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PayrollEditEmployee {...defaultProps} />, legacyEditorOptions)

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1)
    })

    const sentHourlyCompensation = requireDefined(mockMutateAsync.mock.calls[0])[0].request
      .payrollUpdate.employeeCompensations[0].hourlyCompensations[0]
    expect(sentHourlyCompensation).toMatchObject({
      name: 'Regular Hours',
      jobUuid: 'test-job-uuid',
    })
    expect(sentHourlyCompensation).not.toHaveProperty('breakdowns')
  })

  test('passes isTransitionPayroll through to usePreparedPayrollData for a transition payroll', async () => {
    mockUsePayrollsGetSuspense.mockReturnValue({
      data: { payrollShow: { offCycle: true, offCycleReason: PayrollCategory.Transition } },
    })

    renderWithProviders(<PayrollEditEmployee {...defaultProps} />, legacyEditorOptions)

    await waitFor(() => {
      expect(mockUsePreparedPayrollData).toHaveBeenCalledWith(
        expect.objectContaining({ isTransitionPayroll: true }),
      )
    })
  })

  test('does not mark a regular payroll as a transition payroll', async () => {
    renderWithProviders(<PayrollEditEmployee {...defaultProps} />, legacyEditorOptions)

    await waitFor(() => {
      expect(mockUsePreparedPayrollData).toHaveBeenCalledWith(
        expect.objectContaining({ isTransitionPayroll: false }),
      )
    })
  })

  test('selects the compensation matching employeeId, not just the first entry, when prepare returns multiple employees', async () => {
    const otherEmployeeCompensation: PayrollEmployeeCompensationsType = {
      ...mockEmployeeCompensation,
      employeeUuid: 'other-employee-uuid',
    }
    // A transition payroll's roster is fixed by the pay-schedule transition, so prepare
    // returns every employee's compensation rather than just the one being edited.
    mockUsePreparedPayrollData.mockReturnValue({
      preparedPayroll: {
        employeeCompensations: [otherEmployeeCompensation, mockEmployeeCompensation],
        fixedCompensationTypes: [],
        payPeriod: { startDate: '2025-01-01', endDate: '2025-01-15' },
      },
      paySchedule: undefined,
      isLoading: false,
    })
    const user = userEvent.setup()
    renderWithProviders(<PayrollEditEmployee {...defaultProps} />, legacyEditorOptions)

    await user.click(await screen.findByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1)
    })

    const sentCompensation = requireDefined(mockMutateAsync.mock.calls[0])[0].request.payrollUpdate
      .employeeCompensations[0]
    expect(sentCompensation).toMatchObject({ employeeUuid: 'test-employee-uuid' })
  })
})
