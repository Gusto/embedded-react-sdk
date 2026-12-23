import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { RropPayrollEditEmployee } from './RropPayrollEditEmployee'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { handleGetEmployee } from '@/test/mocks/apis/employees'
import { getEmptyEmployeeBankAccounts } from '@/test/mocks/apis/employeesBankAccounts'
import {
  handleGetSubmittedPayroll,
  handleGetUnsubmittedPayroll,
  handlePayrollsPrepare,
  handlePayrollsUpdate,
} from '@/test/mocks/apis/payrolls'
import { componentEvents } from '@/shared/constants'
import { requireDefined } from '@/test-utils/assertions'

const EMPLOYEE_RESPONSE = {
  uuid: 'emp-1',
  first_name: 'John',
  last_name: 'Doe',
  jobs: [{ uuid: 'job-1', title: 'Engineer', primary: true }],
  eligible_paid_time_off: [{ name: 'Vacation Hours', accrual_balance: '40.0' }],
}

function multiWorkweekPrepare(overtimeHours: string) {
  return {
    payroll_uuid: 'payroll-1',
    uuid: 'payroll-1',
    off_cycle: false,
    external: false,
    pay_period: { start_date: '2024-01-01', end_date: '2024-01-14' },
    workweeks: [
      { start_date: '2024-01-01', end_date: '2024-01-07' },
      { start_date: '2024-01-08', end_date: '2024-01-14' },
    ],
    fixed_compensation_types: [{ name: 'Bonus' }],
    employee_compensations: [
      {
        employee_uuid: 'emp-1',
        gross_pay: '2130.88',
        version: 'comp-v1',
        payment_method: 'Direct Deposit',
        hourly_compensations: [
          { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
          {
            job_uuid: 'job-1',
            name: 'Overtime',
            hours: overtimeHours,
            flsa_status: 'Nonexempt',
            // Real per-week breakdowns, as the API returns once overtime is entered for a
            // specific workweek -- needed for the "already revealed" fixture to seed a value
            // into a specific column rather than landing blank (see buildWeekMap).
            breakdowns:
              overtimeHours === '0'
                ? []
                : [
                    { start_date: '2024-01-01', end_date: '2024-01-07', hours: overtimeHours },
                    { start_date: '2024-01-08', end_date: '2024-01-14', hours: '0' },
                  ],
          },
        ],
        fixed_compensations: [],
        paid_time_off: [{ name: 'Vacation Hours', hours: '0' }],
        reimbursements: [],
      },
    ],
  }
}

function exemptSingleWorkweekPrepare() {
  return {
    payroll_uuid: 'payroll-1',
    uuid: 'payroll-1',
    off_cycle: false,
    external: false,
    pay_period: { start_date: '2024-01-01', end_date: '2024-01-07' },
    workweeks: [{ start_date: '2024-01-01', end_date: '2024-01-07' }],
    fixed_compensation_types: [],
    employee_compensations: [
      {
        employee_uuid: 'emp-1',
        gross_pay: '4000.00',
        version: 'comp-exempt',
        payment_method: 'Direct Deposit',
        hourly_compensations: [
          { job_uuid: 'job-1', name: 'Salary', hours: '40', flsa_status: 'Exempt' },
        ],
        fixed_compensations: [],
        paid_time_off: [],
        reimbursements: [],
      },
    ],
  }
}

// A 7-day pay period, so the cap is 7 x 24 = 168 worked hours.
function oneWeekPrepare(jobUuids: string[] = ['job-1']) {
  return {
    payroll_uuid: 'payroll-1',
    uuid: 'payroll-1',
    off_cycle: false,
    external: false,
    pay_period: { start_date: '2024-01-01', end_date: '2024-01-07' },
    workweeks: [{ start_date: '2024-01-01', end_date: '2024-01-07' }],
    fixed_compensation_types: [],
    employee_compensations: [
      {
        employee_uuid: 'emp-1',
        gross_pay: '1000.00',
        version: 'comp-v1',
        payment_method: 'Direct Deposit',
        hourly_compensations: jobUuids.map(jobUuid => ({
          job_uuid: jobUuid,
          name: 'Regular Hours',
          hours: '40',
          flsa_status: 'Nonexempt',
        })),
        fixed_compensations: [],
        paid_time_off: [{ name: 'Vacation Hours', hours: '0' }],
        reimbursements: [],
      },
    ],
  }
}

const PAY_PERIOD_HOURS_CAP_MESSAGE =
  'Total worked hours must be less than or equal to 168 for this pay period'

const PROPS = { employeeId: 'emp-1', companyId: 'company-1', payrollId: 'payroll-1' }

describe('RropPayrollEditEmployee', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
    server.use(
      handleGetEmployee(() => HttpResponse.json(EMPLOYEE_RESPONSE)),
      handleGetUnsubmittedPayroll(),
    )
  })

  it('starts collapsed with a single Hours input and an Add overtime button when overtime is zero', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    expect(await screen.findByRole('spinbutton', { name: /^Regular Hours/ })).toHaveValue(80)
    expect(screen.queryByRole('spinbutton', { name: /^Overtime/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add overtime' })).toBeInTheDocument()
  })

  it('reveals per-workweek columns and the Overtime row when Add overtime is clicked', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await screen.findByRole('button', { name: 'Add overtime' })
    await user.click(screen.getByRole('button', { name: 'Add overtime' }))

    expect(screen.queryByRole('button', { name: 'Add overtime' })).not.toBeInTheDocument()
    expect(
      screen.getByRole('spinbutton', { name: /^Regular Hours Jan 1–Jan 7, 2024/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('spinbutton', { name: /^Regular Hours Jan 8–Jan 14, 2024/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('spinbutton', { name: /^Overtime Jan 1–Jan 7, 2024/ }),
    ).toBeInTheDocument()
  })

  it('starts already split, with no Add overtime button, when the employee already has overtime hours', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('5'))))
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await screen.findByRole('spinbutton', { name: /^Overtime Jan 1–Jan 7, 2024/ })
    expect(screen.getByRole('spinbutton', { name: /^Overtime Jan 1–Jan 7, 2024/ })).toHaveValue(5)
    expect(screen.queryByRole('button', { name: 'Add overtime' })).not.toBeInTheDocument()
  })

  it('shows the workweek info alert only once overtime is on', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await screen.findByRole('button', { name: 'Add overtime' })
    expect(screen.queryByText(/record hours and earnings by work week/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add overtime' }))

    expect(
      screen.getByText(
        "When adding overtime hours, you must record hours and earnings by work week so John Doe's pay is calculated correctly.",
      ),
    ).toBeInTheDocument()
  })

  it('does not show the workweek info alert for an overtime-ineligible employee', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(exemptSingleWorkweekPrepare())))
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await screen.findByRole('spinbutton', { name: /^Salary/ })
    expect(screen.queryByText(/record hours and earnings by work week/)).not.toBeInTheDocument()
  })

  it('never shows Add overtime and stays flat for an overtime-ineligible employee', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(exemptSingleWorkweekPrepare())))
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    expect(await screen.findByRole('spinbutton', { name: /^Salary/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add overtime' })).not.toBeInTheDocument()
  })

  it('shows the remaining time-off balance as hours are entered', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    const timeOffField = await screen.findByRole('spinbutton', { name: /^Vacation Hours/ })
    expect(screen.getByText('40 remaining')).toBeInTheDocument()

    await user.clear(timeOffField)
    await user.type(timeOffField, '8')

    await waitFor(() => {
      expect(screen.getByText('32 remaining')).toBeInTheDocument()
    })
  })

  it('strips the leading zero from a zero-seeded field before submitting', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    let updateBody = null as Record<string, unknown> | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json(multiWorkweekPrepare('0'))
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    // Vacation Hours is seeded with "0". A native number input keeps the leading
    // zero when the user types onto it, so the browser fires onChange with "05" --
    // fireEvent.change reproduces that verbatim (userEvent's number-input
    // simulation normalizes it away, hiding the bug). Absent the stripLeadingZeros
    // transform every bound field carries, that "05" would submit unchanged.
    const timeOffField = await screen.findByRole('spinbutton', { name: /^Vacation Hours/ })
    fireEvent.change(timeOffField, { target: { value: '05' } })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    const compensation = requireDefined(
      (requireDefined(updateBody).employee_compensations as Array<Record<string, unknown>>)[0],
    )
    const vacation = (compensation.paid_time_off as Array<{ name: string; hours: string }>).find(
      entry => entry.name === 'Vacation Hours',
    )
    expect(vacation).toMatchObject({ name: 'Vacation Hours', hours: '5' })
  })

  it('adds, then removes, a one-time reimbursement', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await user.click(await screen.findByRole('button', { name: 'Add one-time reimbursement' }))
    await user.type(screen.getByLabelText(/^Description/), 'Client lunch')
    await user.type(screen.getByLabelText(/^Amount/), '45')
    await user.click(screen.getByRole('button', { name: 'Save reimbursement' }))

    expect(await screen.findByText('Client lunch')).toBeInTheDocument()
    expect(screen.getByText('$45.00')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Remove Client lunch reimbursement/ }))

    await waitFor(() => {
      expect(screen.queryByText('Client lunch')).not.toBeInTheDocument()
    })
  })

  it('shows reimbursements for an employee without a bank account', async () => {
    server.use(
      getEmptyEmployeeBankAccounts,
      handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))),
    )
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    expect(
      await screen.findByRole('button', { name: 'Add one-time reimbursement' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Direct deposit' })).not.toBeInTheDocument()
  })

  it('saves and emits runPayroll/employee/saved with the updated prepared payroll', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const updated = multiWorkweekPrepare('0')
    let updateBody = null as Record<string, unknown> | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json(updated)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await screen.findByRole('spinbutton', { name: /^Regular Hours/ })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.RUN_PAYROLL_EMPLOYEE_SAVED,
        expect.objectContaining({
          payrollPrepared: expect.objectContaining({ uuid: 'payroll-1' }),
        }),
      )
    })
    expect(updateBody).not.toBeNull()
  })

  it('blocks Save and shows the required-workweek error when a revealed row is left partially filled', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const updateResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(multiWorkweekPrepare('0')),
    )
    server.use(handlePayrollsUpdate(updateResolver))

    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await user.click(await screen.findByRole('button', { name: 'Add overtime' }))
    // addOvertime seeds each line's first workweek cell and leaves the second
    // blank -- a partial row. Saving must surface the required-workweek error.
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findAllByText('Enter an amount for every workweek')).not.toHaveLength(0)
    expect(updateResolver).not.toHaveBeenCalled()
  })

  it('saves per-workweek breakdowns once every revealed cell is filled', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    let updateBody = null as Record<string, unknown> | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json(multiWorkweekPrepare('0'))
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await user.click(await screen.findByRole('button', { name: 'Add overtime' }))

    // Regular Hours is seeded into its first cell, so its second must be filled
    // to complete the row. Overtime/Double-overtime are left entirely blank
    // (untouched), which is valid and simply sends nothing for them.
    const regularWeekTwo = screen.getByRole('spinbutton', {
      name: /^Regular Hours Jan 8–Jan 14, 2024/,
    })
    await user.clear(regularWeekTwo)
    await user.type(regularWeekTwo, '0')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledTimes(1)
    })
    expect(updateBody).not.toBeNull()
  })

  it('shows the copy passed to each kind of field', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const updateResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(multiWorkweekPrepare('0')),
    )
    server.use(handlePayrollsUpdate(updateResolver))
    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    fireEvent.change(await screen.findByRole('spinbutton', { name: /^Regular Hours/ }), {
      target: { value: '100000' },
    })
    fireEvent.change(screen.getByRole('spinbutton', { name: /^Bonus/ }), {
      target: { value: '-5' },
    })
    fireEvent.change(screen.getByRole('spinbutton', { name: /^Vacation Hours/ }), {
      target: { value: '-1' },
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText('Hours must be less than or equal to 99,999'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Amount cannot be negative')).toHaveLength(2)
    expect(updateResolver).not.toHaveBeenCalled()
  })

  it('shows the reimbursement amount copy when the draft amount is zero', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await user.click(await screen.findByRole('button', { name: 'Add one-time reimbursement' }))
    await user.type(screen.getByLabelText(/^Amount/), '0')
    await user.click(screen.getByRole('button', { name: 'Save reimbursement' }))

    expect(await screen.findByText('Amount must be greater than zero')).toBeInTheDocument()
  })

  it('shows the already-submitted state with a way back instead of the editor when the payroll is submitted', async () => {
    const user = userEvent.setup()
    const prepareResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(multiWorkweekPrepare('0')),
    )
    server.use(handlePayrollsPrepare(prepareResolver), handleGetSubmittedPayroll())
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    expect(await screen.findByText('This payroll has already been submitted')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back to payroll' }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.RUN_PAYROLL_EMPLOYEE_CANCELLED)
    expect(prepareResolver).not.toHaveBeenCalled()
  })

  it('cancels without calling the update endpoint', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    const updateResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(multiWorkweekPrepare('0')),
    )
    server.use(handlePayrollsUpdate(updateResolver))

    const user = userEvent.setup()
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    await screen.findByRole('spinbutton', { name: /^Regular Hours/ })
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.RUN_PAYROLL_EMPLOYEE_CANCELLED)
    expect(updateResolver).not.toHaveBeenCalled()
  })

  it('renders the payment method options', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))))
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

    expect(await screen.findByLabelText('Direct deposit')).toBeChecked()
    expect(screen.getByLabelText('Check')).not.toBeChecked()
  })

  describe('pay period hours cap', () => {
    it('blocks Save and names the cap when worked hours exceed the pay period', async () => {
      const updateResolver = vi.fn<HttpResponseResolver>(() => HttpResponse.json(oneWeekPrepare()))
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(oneWeekPrepare())),
        handlePayrollsUpdate(updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

      const regularHours = await screen.findByRole('spinbutton', { name: /^Regular Hours/ })
      fireEvent.change(regularHours, { target: { value: '169' } })
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText(PAY_PERIOD_HOURS_CAP_MESSAGE)).toBeInTheDocument()
      expect(updateResolver).not.toHaveBeenCalled()
    })

    it('saves worked hours equal to the pay period cap', async () => {
      let updateBody: unknown = null
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        updateBody = await request.json()
        return HttpResponse.json(oneWeekPrepare())
      })
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(oneWeekPrepare())),
        handlePayrollsUpdate(updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

      const regularHours = await screen.findByRole('spinbutton', { name: /^Regular Hours/ })
      fireEvent.change(regularHours, { target: { value: '168' } })
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(updateResolver).toHaveBeenCalledTimes(1)
      })
      expect(updateBody).toMatchObject({
        employee_compensations: [
          { hourly_compensations: [{ job_uuid: 'job-1', name: 'Regular Hours', hours: '168' }] },
        ],
      })
    })

    it('does not count time off toward the pay period cap', async () => {
      let updateBody: unknown = null
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        updateBody = await request.json()
        return HttpResponse.json(oneWeekPrepare())
      })
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(oneWeekPrepare())),
        handlePayrollsUpdate(updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

      const regularHours = await screen.findByRole('spinbutton', { name: /^Regular Hours/ })
      fireEvent.change(regularHours, { target: { value: '168' } })
      const vacationHours = screen.getByRole('spinbutton', { name: /^Vacation Hours/ })
      fireEvent.change(vacationHours, { target: { value: '8' } })
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(updateResolver).toHaveBeenCalledTimes(1)
      })
      expect(updateBody).toMatchObject({
        employee_compensations: [
          {
            hourly_compensations: [{ name: 'Regular Hours', hours: '168' }],
            paid_time_off: [{ name: 'Vacation Hours', hours: '8' }],
          },
        ],
      })
    })

    it('sums worked hours across every job toward the pay period cap', async () => {
      const updateResolver = vi.fn<HttpResponseResolver>(() =>
        HttpResponse.json(oneWeekPrepare(['job-1', 'job-2'])),
      )
      server.use(
        handleGetEmployee(() =>
          HttpResponse.json({
            ...EMPLOYEE_RESPONSE,
            jobs: [
              { uuid: 'job-1', title: 'Engineer', primary: true },
              { uuid: 'job-2', title: 'Designer', primary: false },
            ],
          }),
        ),
        handlePayrollsPrepare(() => HttpResponse.json(oneWeekPrepare(['job-1', 'job-2']))),
        handlePayrollsUpdate(updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

      const [engineerHours, designerHours] = await screen.findAllByRole('spinbutton', {
        name: /^Regular Hours/,
      })
      if (!engineerHours || !designerHours) {
        throw new Error('Expected a Regular Hours input for each job')
      }
      fireEvent.change(engineerHours, { target: { value: '100' } })
      fireEvent.change(designerHours, { target: { value: '69' } })
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findAllByText(PAY_PERIOD_HOURS_CAP_MESSAGE)).toHaveLength(2)
      expect(updateResolver).not.toHaveBeenCalled()
    })

    it('sums every workweek cell toward the pay period cap once hours are split', async () => {
      const capMessage = 'Total worked hours must be less than or equal to 336 for this pay period'
      let updateBody: unknown = null
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        updateBody = await request.json()
        return HttpResponse.json(multiWorkweekPrepare('0'))
      })
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepare('0'))),
        handlePayrollsUpdate(updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

      await user.click(await screen.findByRole('button', { name: 'Add overtime' }))
      const cell = (name: RegExp) => screen.getByRole('spinbutton', { name })
      fireEvent.change(cell(/^Regular Hours Jan 1–Jan 7, 2024/), { target: { value: '168' } })
      fireEvent.change(cell(/^Regular Hours Jan 8–Jan 14, 2024/), { target: { value: '168' } })
      fireEvent.change(cell(/^Overtime Jan 1–Jan 7, 2024/), { target: { value: '1' } })
      fireEvent.change(cell(/^Overtime Jan 8–Jan 14, 2024/), { target: { value: '0' } })
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findAllByText(capMessage)).toHaveLength(3)
      expect(updateResolver).not.toHaveBeenCalled()

      fireEvent.change(cell(/^Overtime Jan 1–Jan 7, 2024/), { target: { value: '0' } })
      await waitFor(() => {
        expect(screen.queryAllByText(capMessage)).toHaveLength(0)
      })
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(updateResolver).toHaveBeenCalledTimes(1)
      })
      expect(updateBody).toMatchObject({
        employee_compensations: [
          {
            hourly_compensations: expect.arrayContaining([
              expect.objectContaining({
                name: 'Regular Hours',
                hours: '336',
                breakdowns: [
                  expect.objectContaining({ start_date: '2024-01-01', hours: '168' }),
                  expect.objectContaining({ start_date: '2024-01-08', hours: '168' }),
                ],
              }),
            ]),
          },
        ],
      })
    })

    it('clears the cap error on every hours field once the total fits', async () => {
      const updateResolver = vi.fn<HttpResponseResolver>(() =>
        HttpResponse.json(oneWeekPrepare(['job-1', 'job-2'])),
      )
      server.use(
        handleGetEmployee(() =>
          HttpResponse.json({
            ...EMPLOYEE_RESPONSE,
            jobs: [
              { uuid: 'job-1', title: 'Engineer', primary: true },
              { uuid: 'job-2', title: 'Designer', primary: false },
            ],
          }),
        ),
        handlePayrollsPrepare(() => HttpResponse.json(oneWeekPrepare(['job-1', 'job-2']))),
        handlePayrollsUpdate(updateResolver),
      )
      const user = userEvent.setup()
      renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={onEvent} />)

      const [engineerHours, designerHours] = await screen.findAllByRole('spinbutton', {
        name: /^Regular Hours/,
      })
      if (!engineerHours || !designerHours) {
        throw new Error('Expected a Regular Hours input for each job')
      }
      fireEvent.change(engineerHours, { target: { value: '100' } })
      fireEvent.change(designerHours, { target: { value: '69' } })
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findAllByText(PAY_PERIOD_HOURS_CAP_MESSAGE)).toHaveLength(2)

      fireEvent.change(designerHours, { target: { value: '68' } })

      await waitFor(() => {
        expect(screen.queryAllByText(PAY_PERIOD_HOURS_CAP_MESSAGE)).toHaveLength(0)
      })
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => {
        expect(updateResolver).toHaveBeenCalledTimes(1)
      })
    })
  })
})

describe('preapproved time off', () => {
  it('displays approved hours and sends only the additional hours to the API', async () => {
    setupApiTestMocks()
    const user = userEvent.setup()
    const prepare = multiWorkweekPrepare('0')
    const preparedCompensation = {
      ...prepare.employee_compensations[0],
      paid_time_off: [
        { name: 'Vacation Hours', hours: '0', approved_request_hours: '8.5' },
        { name: 'Sick Hours', hours: '0', approved_request_hours: '0.0' },
        { name: 'Holiday Hours', hours: '8' },
      ],
    }
    let updateBody = null as Record<string, unknown> | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as Record<string, unknown>
      return HttpResponse.json({ ...prepare, employee_compensations: [preparedCompensation] })
    })
    server.use(
      handleGetEmployee(() => HttpResponse.json(EMPLOYEE_RESPONSE)),
      handlePayrollsPrepare(() =>
        HttpResponse.json({ ...prepare, employee_compensations: [preparedCompensation] }),
      ),
      handlePayrollsUpdate(updateResolver),
      handleGetUnsubmittedPayroll(),
    )
    renderWithProviders(<RropPayrollEditEmployee {...PROPS} onEvent={vi.fn()} />)

    const table = await screen.findByRole('grid', { name: 'Time off' })
    expect(
      within(table).getByRole('columnheader', { name: 'Preapproved hours' }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: 'Additional hours' }),
    ).toBeInTheDocument()
    expect(within(table).getByText('8.5')).toBeInTheDocument()
    expect(within(table).getAllByRole('spinbutton')).toHaveLength(3)
    expect(within(table).queryByText('N/A')).not.toBeInTheDocument()
    expect(within(table).getByRole('row', { name: /Sick Hours/ }).children[1]?.textContent).toBe('')
    expect(within(table).getByRole('row', { name: /Holiday Hours/ }).children[1]?.textContent).toBe(
      '',
    )
    const input = within(table).getByRole('spinbutton', { name: /^Vacation Hours/ })
    expect(input).toHaveValue(0)
    expect(within(table).getByText('40 remaining')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '3')
    expect(within(table).getByText('37 remaining')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => {
      expect(updateResolver).toHaveBeenCalledOnce()
    })
    expect(updateBody).toMatchObject({
      employee_compensations: [
        {
          paid_time_off: [
            { name: 'Vacation Hours', hours: '3' },
            { name: 'Sick Hours', hours: '0' },
            { name: 'Holiday Hours', hours: '8' },
          ],
        },
      ],
    })
    expect(JSON.stringify(updateBody)).not.toContain('approved_request_hours')
  })
})
