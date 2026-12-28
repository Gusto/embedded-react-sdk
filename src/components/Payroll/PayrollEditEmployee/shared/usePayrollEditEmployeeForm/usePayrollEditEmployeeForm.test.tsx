import { renderHook, act, waitFor } from '@testing-library/react'
import { Suspense, type ReactNode } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import {
  usePayrollEditEmployeeForm,
  type UsePayrollEditEmployeeFormResult,
} from './usePayrollEditEmployeeForm'
import { isSplitByWorkweek, type EarningEntry, type HourEntry } from './fields'
import { PayrollEditEmployeeErrorCodes } from './payrollEditEmployeeSchema'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { createSdkQueryClient } from '@/contexts/ApiProvider/createSdkQueryClient'
import { handleGetEmployee } from '@/test/mocks/apis/employees'
import {
  handleGetSubmittedPayroll,
  handleGetUnsubmittedPayroll,
  handlePayrollsPrepare,
  handlePayrollsUpdate,
} from '@/test/mocks/apis/payrolls'
import { getEmptyEmployeeBankAccounts } from '@/test/mocks/apis/employeesBankAccounts'
import { requireDefined } from '@/test-utils/assertions'

type ReadyResult = Extract<UsePayrollEditEmployeeFormResult, { isLoading: false }>

function assertReady(result: UsePayrollEditEmployeeFormResult): asserts result is ReadyResult {
  if (result.isLoading) {
    throw new Error('Expected hook to be ready but it is still loading')
  }
}

const EMPLOYEE_RESPONSE = {
  uuid: 'emp-1',
  first_name: 'John',
  last_name: 'Doe',
  jobs: [{ uuid: 'job-1', title: 'Engineer', primary: true }],
}

const SINGLE_WORKWEEK_PREPARE = {
  payroll_uuid: 'payroll-1',
  uuid: 'payroll-1',
  off_cycle: false,
  external: false,
  pay_period: { start_date: '2024-01-01', end_date: '2024-01-07' },
  workweeks: [{ start_date: '2024-01-01', end_date: '2024-01-07' }],
  fixed_compensation_types: [
    { name: 'Bonus' },
    { name: 'Commission' },
    { name: 'Correction Payment' },
    { name: 'Cash Tips' },
    { name: 'Paycheck Tips' },
    { name: 'Reimbursement' },
  ],
  employee_compensations: [
    {
      employee_uuid: 'emp-1',
      gross_pay: '1000.00',
      version: 'comp-v1',
      payment_method: 'Direct Deposit',
      hourly_compensations: [
        { job_uuid: 'job-1', name: 'Regular Hours', hours: '40.0', flsa_status: 'Nonexempt' },
      ],
      fixed_compensations: [{ job_uuid: 'job-1', name: 'Bonus', amount: '500' }],
      paid_time_off: [],
      reimbursements: [],
    },
  ],
}

const MULTI_WORKWEEK_PREPARE = {
  payroll_uuid: 'payroll-1',
  uuid: 'payroll-1',
  off_cycle: false,
  external: false,
  pay_period: { start_date: '2024-01-01', end_date: '2024-01-14' },
  workweeks: [
    { start_date: '2024-01-01', end_date: '2024-01-07' },
    { start_date: '2024-01-08', end_date: '2024-01-14' },
  ],
  employee_compensations: [
    {
      employee_uuid: 'emp-1',
      gross_pay: '1500.00',
      version: 'comp-v2',
      payment_method: 'Direct Deposit',
      hourly_compensations: [
        {
          job_uuid: 'job-1',
          name: 'Regular Hours',
          hours: '60.0',
          flsa_status: 'Nonexempt',
          breakdowns: [
            { start_date: '2024-01-01', end_date: '2024-01-07', hours: '40.0' },
            { start_date: '2024-01-08', end_date: '2024-01-14', hours: '20.0' },
          ],
        },
      ],
      fixed_compensations: [],
      paid_time_off: [],
      reimbursements: [],
    },
  ],
}

const MULTI_WORKWEEK_NO_BREAKDOWNS_PREPARE = {
  payroll_uuid: 'payroll-1',
  uuid: 'payroll-1',
  off_cycle: false,
  external: false,
  pay_period: { start_date: '2024-01-01', end_date: '2024-01-14' },
  workweeks: [
    { start_date: '2024-01-01', end_date: '2024-01-07' },
    { start_date: '2024-01-08', end_date: '2024-01-14' },
  ],
  employee_compensations: [
    {
      employee_uuid: 'emp-1',
      gross_pay: '1200.00',
      version: 'comp-v3',
      payment_method: 'Direct Deposit',
      hourly_compensations: [
        {
          job_uuid: 'job-1',
          name: 'Regular Hours',
          hours: '80.000',
          flsa_status: 'Nonexempt',
          breakdowns: [],
        },
      ],
      fixed_compensations: [],
      paid_time_off: [],
      reimbursements: [],
    },
  ],
}

interface CapturedBreakdown {
  start_date?: string
  end_date?: string
  hours?: string
  amount?: string
}
interface CapturedComp {
  employee_uuid?: string
  version?: string
  payment_method?: string
  hourly_compensations?: Array<{
    job_uuid?: string
    name?: string
    hours?: string
    breakdowns?: CapturedBreakdown[]
  }>
  fixed_compensations?: Array<{ name?: string; amount?: string; breakdowns?: CapturedBreakdown[] }>
}
interface CapturedBody {
  employee_compensations: CapturedComp[]
}

// A two-workweek payroll with a given FLSA status. Its Regular Hours line carries
// no per-workweek breakdowns, so an eligible employee starts collapsed (withOvertime
// off) until `addOvertime` -- the split path the reveal-based tests exercise.
function multiWorkweekPrepareWithFlsa(flsaStatus: string | undefined) {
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
    employee_compensations: [
      {
        employee_uuid: 'emp-1',
        gross_pay: '1500.00',
        version: 'comp-flsa',
        payment_method: 'Direct Deposit',
        hourly_compensations: [
          {
            job_uuid: 'job-1',
            name: 'Regular Hours',
            hours: '60.0',
            ...(flsaStatus ? { flsa_status: flsaStatus } : {}),
          },
        ],
        fixed_compensations: [{ job_uuid: 'job-1', name: 'Bonus', amount: '500' }],
        paid_time_off: [],
        reimbursements: [],
      },
    ],
  }
}

const HOOK_PROPS = { employeeId: 'emp-1', companyId: 'company-1', payrollId: 'payroll-1' }

// The hook uses Suspense queries; in the real component BaseBoundaries supplies the
// boundary, so the test wrapper provides one too.
function Wrapper({ children }: { children: ReactNode }) {
  return (
    <GustoTestProvider>
      <Suspense fallback={null}>{children}</Suspense>
    </GustoTestProvider>
  )
}

function renderPayrollEditEmployeeForm() {
  return renderHook(() => usePayrollEditEmployeeForm(HOOK_PROPS), { wrapper: Wrapper })
}

function renderPayrollEditEmployeeFormWithClient(queryClient: QueryClient) {
  return renderHook(() => usePayrollEditEmployeeForm(HOOK_PROPS), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <GustoTestProvider queryClient={queryClient}>
        <Suspense fallback={null}>{children}</Suspense>
      </GustoTestProvider>
    ),
  })
}

const ALREADY_SUBMITTED_ERROR = {
  category: 'api_error',
  message:
    'This payroll has already been submitted, so it can no longer be edited. To make changes, cancel the payroll and run it again.',
}

describe('usePayrollEditEmployeeForm', () => {
  beforeEach(() => {
    setupApiTestMocks()
    server.use(
      handleGetEmployee(() => HttpResponse.json(EMPLOYEE_RESPONSE)),
      handleGetUnsubmittedPayroll(),
    )
  })

  it('preserves the single unnamed off-cycle reimbursement through save and a fresh reload', async () => {
    let saved = false
    const prepared = {
      ...SINGLE_WORKWEEK_PREPARE,
      off_cycle: true,
      off_cycle_reason: 'Bonus',
      fixed_compensation_types: [{ name: 'Bonus' }],
      employee_compensations: SINGLE_WORKWEEK_PREPARE.employee_compensations.map(compensation => ({
        ...compensation,
        reimbursements: [{ description: null, amount: '50.0', recurring: false }],
      })),
    }
    const prepareResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json({
        ...prepared,
        employee_compensations: prepared.employee_compensations.map(compensation => ({
          ...compensation,
          version: saved ? 'comp-v2' : 'comp-v1',
        })),
      }),
    )
    let body: unknown
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      body = await request.json()
      saved = true
      return HttpResponse.json(prepared)
    })
    server.use(handlePayrollsPrepare(prepareResolver), handlePayrollsUpdate(updateResolver))

    const first = renderPayrollEditEmployeeFormWithClient(createSdkQueryClient())
    await waitFor(() => {
      assertReady(first.result.current)
    })
    assertReady(first.result.current)
    expect(first.result.current.data.reimbursements).toMatchObject([{ amount: '50.0' }])
    await act(async () => {
      assertReady(first.result.current)
      await first.result.current.actions.onSubmit()
    })
    expect(updateResolver).toHaveBeenCalledTimes(1)
    expect(body).toMatchObject({
      employee_compensations: [
        {
          fixed_compensations: [{ job_uuid: 'job-1', name: 'Bonus', amount: '500' }],
          reimbursements: [{ amount: '50.00' }],
        },
      ],
    })
    first.unmount()

    const reloaded = renderPayrollEditEmployeeFormWithClient(createSdkQueryClient())
    await waitFor(() => {
      assertReady(reloaded.result.current)
      expect(reloaded.result.current.data.employeeCompensation).toMatchObject({
        version: 'comp-v2',
        reimbursements: [{ description: null, amount: '50.0' }],
      })
    })
    assertReady(reloaded.result.current)
    expect(reloaded.result.current.data.reimbursements).toMatchObject([{ amount: '50.0' }])
    expect(prepareResolver.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
      updateResolver.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it.each([false, true])(
    'adds and removes array reimbursements through the update operation (off-cycle: %s)',
    async offCycle => {
      const prepared = {
        ...SINGLE_WORKWEEK_PREPARE,
        off_cycle: offCycle,
        ...(offCycle ? { off_cycle_reason: 'Bonus' } : {}),
        fixed_compensation_types: [{ name: 'Bonus' }],
        employee_compensations: SINGLE_WORKWEEK_PREPARE.employee_compensations.map(
          compensation => ({
            ...compensation,
            reimbursements: [
              { uuid: 'reimb-1', description: 'Travel', amount: '75.50', recurring: false },
            ],
          }),
        ),
      }
      let body: unknown
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(prepared)
      })
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(prepared)),
        handlePayrollsUpdate(updateResolver),
      )
      const { result } = renderPayrollEditEmployeeForm()
      await waitFor(() => {
        assertReady(result.current)
      })
      assertReady(result.current)
      expect(result.current.data.reimbursements).toHaveLength(1)
      act(() => {
        assertReady(result.current)
        const { removeReimbursement, beginAddReimbursement } = result.current.actions
        if (!removeReimbursement || !beginAddReimbursement)
          throw new Error('Expected reimbursement controls')
        removeReimbursement(0)
        beginAddReimbursement()
        result.current.form.hookFormInternals.formMethods.setValue('reimbursementDraft', {
          description: 'Office supplies',
          amount: '25.00',
        })
      })
      act(() => {
        assertReady(result.current)
        const { saveReimbursement } = result.current.actions
        if (!saveReimbursement) throw new Error('Expected reimbursement save action')
        saveReimbursement()
      })
      await act(async () => {
        assertReady(result.current)
        await result.current.actions.onSubmit()
      })
      expect(updateResolver).toHaveBeenCalledTimes(1)
      expect(body).toMatchObject({
        employee_compensations: [
          {
            reimbursements: [
              { uuid: 'reimb-1', description: 'Travel', amount: '0' },
              { description: 'Office supplies', amount: '25.00' },
            ],
          },
        ],
      })
    },
  )

  it.each([false, true])(
    'preserves existing array reimbursements when controls are hidden (off-cycle: %s)',
    async offCycle => {
      const prepared = {
        ...SINGLE_WORKWEEK_PREPARE,
        off_cycle: offCycle,
        ...(offCycle ? { off_cycle_reason: 'Bonus' } : {}),
        fixed_compensation_types: [{ name: 'Bonus' }],
        employee_compensations: SINGLE_WORKWEEK_PREPARE.employee_compensations.map(
          compensation => ({
            ...compensation,
            reimbursements: [
              { uuid: 'reimb-1', description: 'Travel', amount: '75.50', recurring: false },
              { description: null, amount: '12.25', recurring: false },
            ],
          }),
        ),
      }
      let body: unknown
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(prepared)
      })
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(prepared)),
        handlePayrollsUpdate(updateResolver),
      )
      const { result } = renderHook(
        () => usePayrollEditEmployeeForm({ ...HOOK_PROPS, withReimbursements: false }),
        { wrapper: Wrapper },
      )
      await waitFor(() => {
        assertReady(result.current)
      })
      assertReady(result.current)
      expect(result.current.data.reimbursements).toBeUndefined()
      expect(result.current.form.Fields.reimbursementDraft).toBeUndefined()
      expect(result.current.form.reimbursementDraft).toBeUndefined()
      expect(result.current.actions.beginAddReimbursement).toBeUndefined()
      expect(result.current.actions.saveReimbursement).toBeUndefined()
      expect(result.current.actions.cancelReimbursement).toBeUndefined()
      expect(result.current.actions.removeReimbursement).toBeUndefined()

      act(() => {
        assertReady(result.current)
        result.current.form.hookFormInternals.formMethods.setValue('paymentMethod', 'Check')
      })
      await act(async () => {
        assertReady(result.current)
        await result.current.actions.onSubmit()
      })

      expect(updateResolver).toHaveBeenCalledTimes(1)
      expect(body).toMatchObject({
        employee_compensations: [
          {
            payment_method: 'Check',
            fixed_compensations: [{ job_uuid: 'job-1', name: 'Bonus', amount: '500' }],
            reimbursements: [
              { uuid: 'reimb-1', description: 'Travel', amount: '75.50' },
              { amount: '12.25' },
            ],
          },
        ],
      })
    },
  )

  it('transitions from loading to ready with the prepared payroll and normalized workweeks', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(SINGLE_WORKWEEK_PREPARE)))

    const { result } = renderPayrollEditEmployeeForm()

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    assertReady(result.current)
    expect(result.current.data.employee).toMatchObject({ firstName: 'John', lastName: 'Doe' })
    expect(result.current.data.employeeCompensation).toMatchObject({ grossPay: '1000.00' })
    expect(result.current.data.isMultipleWorkweeks).toBe(false)
    expect(result.current.data.preparedPayroll.workweeks).toHaveLength(1)
    expect(result.current.status).toEqual({ isPending: false, mode: 'update' })
  })

  it('skips prepare and reports an already-submitted error when the payroll is submitted', async () => {
    const prepareResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(SINGLE_WORKWEEK_PREPARE),
    )
    server.use(handlePayrollsPrepare(prepareResolver), handleGetSubmittedPayroll())

    const { result } = renderPayrollEditEmployeeForm()

    await waitFor(() => {
      expect(result.current.errorHandling.errors).toMatchObject([ALREADY_SUBMITTED_ERROR])
    })
    expect(result.current).toMatchObject({ isLoading: true, isPayrollAlreadySubmitted: true })
    expect(prepareResolver).not.toHaveBeenCalled()
  })

  it('waits for a fresh payroll read instead of trusting a stale cached status', async () => {
    const queryClient = createSdkQueryClient()
    const prepareResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(SINGLE_WORKWEEK_PREPARE),
    )
    server.use(handlePayrollsPrepare(prepareResolver))
    const firstVisit = renderPayrollEditEmployeeFormWithClient(queryClient)
    await waitFor(() => {
      expect(firstVisit.result.current.isLoading).toBe(false)
    })
    firstVisit.unmount()

    server.use(handleGetSubmittedPayroll())
    await queryClient.invalidateQueries()
    const { result } = renderPayrollEditEmployeeFormWithClient(queryClient)

    await waitFor(() => {
      expect(result.current.errorHandling.errors).toMatchObject([ALREADY_SUBMITTED_ERROR])
    })
    expect(prepareResolver).toHaveBeenCalledTimes(1)
  })

  it('recovers on retry once the payroll is cancelled elsewhere', async () => {
    let releasePrepare = () => {}
    const prepareReleased = new Promise<void>(resolve => {
      releasePrepare = resolve
    })
    const prepareResolver = vi.fn<HttpResponseResolver>(async () => {
      await prepareReleased
      return HttpResponse.json(SINGLE_WORKWEEK_PREPARE)
    })
    server.use(handlePayrollsPrepare(prepareResolver), handleGetSubmittedPayroll())
    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current).toMatchObject({ isLoading: true, isPayrollAlreadySubmitted: true })
    })

    server.use(handleGetUnsubmittedPayroll())
    act(() => {
      result.current.errorHandling.retryQueries()
    })

    await waitFor(() => {
      expect(result.current).toMatchObject({ isLoading: true, isPayrollAlreadySubmitted: false })
    })
    releasePrepare()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    expect(prepareResolver).toHaveBeenCalledTimes(1)
  })

  it('submits totals without breakdowns for a single-workweek pay period', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(SINGLE_WORKWEEK_PREPARE)))

    let updatePath: string | null = null
    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updatePath = new URL(request.url).pathname
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(SINGLE_WORKWEEK_PREPARE)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    const ready = result.current

    let submitResult: Awaited<ReturnType<typeof ready.actions.onSubmit>>
    await act(async () => {
      submitResult = await ready.actions.onSubmit()
    })

    expect(updateResolver).toHaveBeenCalledTimes(1)
    expect(updatePath).toBe('/v1/companies/company-1/payrolls/payroll-1')

    const compensation = requireDefined(requireDefined(updateBody).employee_compensations[0])
    expect(compensation).toMatchObject({ employee_uuid: 'emp-1', version: 'comp-v1' })

    const hourly = requireDefined(requireDefined(compensation.hourly_compensations)[0])
    expect(hourly).toMatchObject({ job_uuid: 'job-1', name: 'Regular Hours', hours: '40' })
    expect(hourly).not.toHaveProperty('breakdowns')

    const fixed = requireDefined(requireDefined(compensation.fixed_compensations)[0])
    expect(fixed).toMatchObject({ name: 'Bonus', amount: '500' })
    expect(fixed).not.toHaveProperty('breakdowns')

    expect(submitResult).toEqual(expect.objectContaining({ mode: 'update' }))
  })

  it('starts split from matching breakdowns and tiles every workweek on submit', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(MULTI_WORKWEEK_PREPARE)))

    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(MULTI_WORKWEEK_PREPARE)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    // This fixture's Regular Hours line already carries per-week breakdowns
    // matching the workweeks, so the editor starts split with each cell
    // populated -- submit tiles them without any reveal.
    expect(result.current.data.withOvertime).toBe(true)
    expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(true)
    const ready = result.current

    await act(async () => {
      await ready.actions.onSubmit()
    })

    expect(updateResolver).toHaveBeenCalledTimes(1)
    const hourly = requireDefined(
      requireDefined(
        requireDefined(requireDefined(updateBody).employee_compensations[0]).hourly_compensations,
      )[0],
    )
    expect(hourly).toMatchObject({ name: 'Regular Hours', hours: '60' })
    expect(hourly.breakdowns).toEqual([
      { start_date: '2024-01-01', end_date: '2024-01-07', hours: '40' },
      { start_date: '2024-01-08', end_date: '2024-01-14', hours: '20' },
    ])

    const tiledHours = requireDefined(hourly.breakdowns).reduce(
      (sum, breakdown) => sum + parseFloat(breakdown.hours ?? '0'),
      0,
    )
    expect(String(tiledHours)).toBe(hourly.hours)
  })

  it('seeds every company earning type, bucketed by overtime inclusion', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(SINGLE_WORKWEEK_PREPARE)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    const { form, data } = result.current

    expect(Array.isArray(requireDefined(form.Fields.jobs[0]).hours)).toBe(true)
    expect(
      (requireDefined(form.Fields.jobs[0]).hours as HourEntry[]).map(entry => entry.name),
    ).toContain('Regular Hours')
    // Every company earning type is seeded (like the stable editor), even ones the prepared
    // payroll has no fixed compensation for. Overtime-included types (Bonus, Commission,
    // Correction Payment) become additional earnings; the rest (Cash/Paycheck Tips) become other.
    expect(
      (form.Fields.overtimeIncludedEarnings as EarningEntry[]).map(entry => entry.name),
    ).toEqual(['Bonus', 'Commission', 'Correction Payment'])
    expect(form.Fields.overtimeExcludedEarnings.map(entry => entry.id)).toEqual([
      'Cash Tips',
      'Paycheck Tips',
    ])
    expect(typeof form.Fields.paymentMethod).toBe('function')
    expect(data.isMultipleWorkweeks).toBe(false)
  })

  it('splits the hours section by workweek once addOvertime is called for a multi-workweek pay period', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(MULTI_WORKWEEK_NO_BREAKDOWNS_PREPARE)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    // No overtime and no matching breakdowns in this fixture, so it starts collapsed.
    expect(result.current.data.withOvertime).toBe(false)
    expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(false)
    expect(result.current.data.isMultipleWorkweeks).toBe(true)

    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })

    await waitFor(() => {
      assertReady(result.current)
      const { hours } = requireDefined(result.current.form.Fields.jobs[0])
      expect(isSplitByWorkweek(hours)).toBe(true)
      expect(Object.keys(hours as Record<string, HourEntry[]>)).toEqual([
        '2024-01-01',
        '2024-01-08',
      ])
    })
  })

  it('groups hours into one jobs entry per job, with titles', async () => {
    server.use(
      handleGetEmployee(() =>
        HttpResponse.json({
          uuid: 'emp-1',
          first_name: 'John',
          last_name: 'Doe',
          jobs: [
            { uuid: 'job-1', title: 'Engineer', primary: true },
            { uuid: 'job-2', title: 'Barista', primary: false },
          ],
        }),
      ),
    )
    server.use(
      handlePayrollsPrepare(() =>
        HttpResponse.json({
          ...SINGLE_WORKWEEK_PREPARE,
          employee_compensations: [
            {
              ...SINGLE_WORKWEEK_PREPARE.employee_compensations[0],
              fixed_compensations: [],
              hourly_compensations: [
                {
                  job_uuid: 'job-1',
                  name: 'Regular Hours',
                  hours: '40.0',
                  flsa_status: 'Nonexempt',
                },
                {
                  job_uuid: 'job-2',
                  name: 'Regular Hours',
                  hours: '10.0',
                  flsa_status: 'Nonexempt',
                },
              ],
            },
          ],
        }),
      ),
    )

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    expect(
      result.current.form.Fields.jobs.map(job => ({ jobUuid: job.jobUuid, title: job.title })),
    ).toEqual([
      { jobUuid: 'job-1', title: 'Engineer' },
      { jobUuid: 'job-2', title: 'Barista' },
    ])
    expect(
      (requireDefined(result.current.form.Fields.jobs[1]).hours as HourEntry[])[0],
    ).toMatchObject({
      jobUuid: 'job-2',
      name: 'Regular Hours',
    })
  })

  it('resends the original total without breakdowns when a multi-workweek line is left unsplit', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(MULTI_WORKWEEK_NO_BREAKDOWNS_PREPARE)))

    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(MULTI_WORKWEEK_NO_BREAKDOWNS_PREPARE)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    // No existing overtime, so this starts collapsed (flat) by default -- no
    // reveal needed; collapsed is itself the "left unsplit" state under test.
    expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(false)
    const ready = result.current

    // Save without touching any week cell.
    await act(async () => {
      await ready.actions.onSubmit()
    })

    const hourly = requireDefined(
      requireDefined(
        requireDefined(requireDefined(updateBody).employee_compensations[0]).hourly_compensations,
      )[0],
    )
    expect(hourly.hours).toBe('80')
    expect(hourly).not.toHaveProperty('breakdowns')
  })

  it.each(['Nonexempt', 'Salaried Nonexempt', 'Commission Only Nonexempt'])(
    'splits hours by workweek once revealed for the overtime-eligible status %s',
    async flsaStatus => {
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepareWithFlsa(flsaStatus))),
      )
      const { result } = renderPayrollEditEmployeeForm()
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      assertReady(result.current)
      expect(result.current.data.isOvertimeEligible).toBe(true)
      // No existing overtime in this fixture, so it starts collapsed.
      expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(
        false,
      )

      act(() => {
        assertReady(result.current)
        result.current.actions.addOvertime()
      })

      await waitFor(() => {
        assertReady(result.current)
        expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(
          true,
        )
        expect(isSplitByWorkweek(result.current.form.Fields.overtimeIncludedEarnings)).toBe(true)
      })
    },
  )

  it.each(['Exempt', 'Owner', 'Commission Only Exempt'])(
    'renders flat on a multi-workweek payroll for the overtime-ineligible status %s',
    async flsaStatus => {
      server.use(
        handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepareWithFlsa(flsaStatus))),
      )
      const { result } = renderPayrollEditEmployeeForm()
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      assertReady(result.current)
      expect(result.current.data.isOvertimeEligible).toBe(false)
      expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(
        false,
      )
      expect(isSplitByWorkweek(result.current.form.Fields.overtimeIncludedEarnings)).toBe(false)
    },
  )

  it('defaults to flat when the FLSA status is unknown', async () => {
    server.use(
      handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepareWithFlsa(undefined))),
    )
    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.isOvertimeEligible).toBe(false)
    expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(false)
  })

  it('falls back to the primary job compensation FLSA status when the prepared line has none', async () => {
    server.use(
      handleGetEmployee(() =>
        HttpResponse.json({
          ...EMPLOYEE_RESPONSE,
          jobs: [
            {
              uuid: 'job-1',
              title: 'Engineer',
              primary: true,
              compensations: [{ uuid: 'comp-1', flsa_status: 'Nonexempt' }],
            },
          ],
        }),
      ),
      handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepareWithFlsa(undefined))),
    )
    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.isOvertimeEligible).toBe(true)

    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })

    await waitFor(() => {
      assertReady(result.current)
      expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(true)
    })
  })

  it('submits the total with no breakdowns for an overtime-ineligible multi-workweek line', async () => {
    server.use(
      handlePayrollsPrepare(() => HttpResponse.json(multiWorkweekPrepareWithFlsa('Exempt'))),
    )
    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(multiWorkweekPrepareWithFlsa('Exempt'))
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    const ready = result.current
    await act(async () => {
      await ready.actions.onSubmit()
    })

    const hourly = requireDefined(
      requireDefined(
        requireDefined(requireDefined(updateBody).employee_compensations[0]).hourly_compensations,
      )[0],
    )
    expect(hourly).toMatchObject({ name: 'Regular Hours', hours: '60' })
    expect(hourly).not.toHaveProperty('breakdowns')
  })

  it('submits per-line breakdowns for each filled row once every cell is entered after addOvertime', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '40', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '0', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))
    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(prepare)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    // No existing overtime and no matching breakdowns, so it starts collapsed.
    expect(result.current.data.withOvertime).toBe(false)
    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })
    await waitFor(() => {
      assertReady(result.current)
      expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(true)
    })
    const ready = result.current

    // addOvertime seeded each line's first cell (Regular 40, Overtime 0); the
    // remaining cells must be filled before submit is allowed. Fill both rows.
    act(() => {
      const { setValue } = ready.form.hookFormInternals.formMethods
      setValue('hours.job-1.Regular Hours.2024-01-08', '0')
      setValue('hours.job-1.Overtime.2024-01-01', '5')
      setValue('hours.job-1.Overtime.2024-01-08', '0')
    })
    await act(async () => {
      await ready.actions.onSubmit()
    })

    expect(updateResolver).toHaveBeenCalledTimes(1)
    const hourly = requireDefined(
      requireDefined(requireDefined(updateBody).employee_compensations[0]).hourly_compensations,
    )
    const overtime = requireDefined(hourly.find(line => line.name === 'Overtime'))
    expect(overtime.hours).toBe('5')
    expect(overtime.breakdowns).toEqual([
      { start_date: '2024-01-01', end_date: '2024-01-07', hours: '5' },
      { start_date: '2024-01-08', end_date: '2024-01-14', hours: '0' },
    ])
    const regularHours = requireDefined(hourly.find(line => line.name === 'Regular Hours'))
    expect(regularHours.hours).toBe('40')
    expect(regularHours.breakdowns).toEqual([
      { start_date: '2024-01-01', end_date: '2024-01-07', hours: '40' },
      { start_date: '2024-01-08', end_date: '2024-01-14', hours: '0' },
    ])
  })

  it('persists a live-edited collapsed value into the first workweek cell when addOvertime is called', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '40', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '0', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.withOvertime).toBe(false)
    const ready = result.current

    // Edit the collapsed Regular Hours value before revealing overtime.
    act(() => {
      ready.form.hookFormInternals.formMethods.setValue(
        'hours.job-1.Regular Hours.2024-01-01',
        '32',
      )
    })

    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })
    await waitFor(() => {
      assertReady(result.current)
      expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(true)
    })

    // The edited value persists into the first workweek cell rather than
    // reverting to the API total of 40.
    expect(
      result.current.form.hookFormInternals.formMethods.getValues(
        'hours.job-1.Regular Hours.2024-01-01',
      ),
    ).toBe('32')
  })

  it('blocks submit and does not call the update endpoint when an amount is negative', async () => {
    server.use(handlePayrollsPrepare(() => HttpResponse.json(SINGLE_WORKWEEK_PREPARE)))
    const updateResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(SINGLE_WORKWEEK_PREPARE),
    )
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    const ready = result.current

    act(() => {
      ready.form.hookFormInternals.formMethods.setValue(
        'hours.job-1.Regular Hours.2024-01-01',
        '-5',
      )
    })

    let submitResult: Awaited<ReturnType<typeof ready.actions.onSubmit>>
    await act(async () => {
      submitResult = await ready.actions.onSubmit()
    })

    expect(submitResult).toBeUndefined()
    expect(updateResolver).not.toHaveBeenCalled()
  })

  it('starts collapsed (flat, overtime hidden) for an eligible employee with no existing overtime', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '0', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    expect(result.current.data.withOvertime).toBe(false)
    const job = requireDefined(result.current.form.Fields.jobs[0])
    expect(isSplitByWorkweek(job.hours)).toBe(false)
    expect((job.hours as HourEntry[]).map(entry => entry.name)).toEqual(['Regular Hours'])
  })

  it('starts split (overtime visible) for an eligible employee with existing overtime hours', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '5', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    expect(result.current.data.withOvertime).toBe(true)
    const job = requireDefined(result.current.form.Fields.jobs[0])
    expect(isSplitByWorkweek(job.hours)).toBe(true)
    expect(
      requireDefined(Object.values(job.hours as Record<string, HourEntry[]>)[0]).map(
        entry => entry.name,
      ),
    ).toEqual(expect.arrayContaining(['Regular Hours', 'Overtime']))
  })

  it('prepopulates Regular Hours from real per-week breakdowns when already split on load', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            // Regular Hours carries a real, uneven per-week breakdown (40/20) --
            // distinct from what an even split of the 60 total (30/30) would be.
            ...requireDefined(MULTI_WORKWEEK_PREPARE.employee_compensations[0])
              .hourly_compensations,
            {
              job_uuid: 'job-1',
              name: 'Overtime',
              hours: '5',
              flsa_status: 'Nonexempt',
              breakdowns: [
                { start_date: '2024-01-01', end_date: '2024-01-07', hours: '5.0' },
                { start_date: '2024-01-08', end_date: '2024-01-14', hours: '0.0' },
              ],
            },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.withOvertime).toBe(true)

    const { getValues } = result.current.form.hookFormInternals.formMethods
    expect(getValues('hours.job-1.Regular Hours.2024-01-01')).toBe('40')
    expect(getValues('hours.job-1.Regular Hours.2024-01-08')).toBe('20')
  })

  it('addOvertime splits the hours section and un-hides the Overtime row', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '0', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.withOvertime).toBe(false)

    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })

    await waitFor(() => {
      assertReady(result.current)
      expect(result.current.data.withOvertime).toBe(true)
    })
    const job = requireDefined(result.current.form.Fields.jobs[0])
    expect(isSplitByWorkweek(job.hours)).toBe(true)
    const weekOne = requireDefined((job.hours as Record<string, HourEntry[]>)['2024-01-01'])
    expect(weekOne.map(entry => entry.name)).toEqual(
      expect.arrayContaining(['Regular Hours', 'Overtime']),
    )
  })

  it('populates only the first workweek cell on load for overtime hours without matching breakdowns', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            // Overtime hours exist (so the split shows on load), but no line
            // carries per-week breakdowns matching the workweeks -- so each line
            // seeds only its first cell with its total, leaving the rest blank.
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '5', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.withOvertime).toBe(true)
    expect(isSplitByWorkweek(requireDefined(result.current.form.Fields.jobs[0]).hours)).toBe(true)

    const { getValues } = result.current.form.hookFormInternals.formMethods
    expect(getValues('hours.job-1.Regular Hours.2024-01-01')).toBe('80')
    expect(getValues('hours.job-1.Regular Hours.2024-01-08')).toBe('')
    expect(getValues('hours.job-1.Overtime.2024-01-01')).toBe('5')
    expect(getValues('hours.job-1.Overtime.2024-01-08')).toBe('')
  })

  it('blocks submit and does not call the update endpoint when a revealed row is left partially filled', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '0', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))
    const updateResolver = vi.fn<HttpResponseResolver>(() => HttpResponse.json(prepare))
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    // addOvertime seeds each line's first cell (Regular 80, Overtime 0) and
    // leaves the second workweek blank -- a partial row. Saving without filling
    // those cells must be blocked by the per-row validation.
    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })
    await waitFor(() => {
      assertReady(result.current)
      expect(result.current.data.withOvertime).toBe(true)
    })
    const ready = result.current

    let submitResult: Awaited<ReturnType<typeof ready.actions.onSubmit>>
    await act(async () => {
      submitResult = await ready.actions.onSubmit()
    })

    expect(submitResult).toBeUndefined()
    expect(updateResolver).not.toHaveBeenCalled()
    const error = ready.form.hookFormInternals.formMethods.getFieldState(
      'hours.job-1.Regular Hours.2024-01-08',
    ).error
    expect(error?.message).toBe(PayrollEditEmployeeErrorCodes.REQUIRED_WORKWEEK)
  })

  it('omits an entirely-blank line while sending breakdowns for its filled sibling', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            { job_uuid: 'job-1', name: 'Regular Hours', hours: '80', flsa_status: 'Nonexempt' },
            { job_uuid: 'job-1', name: 'Overtime', hours: '0', flsa_status: 'Nonexempt' },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))
    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(prepare)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    act(() => {
      assertReady(result.current)
      result.current.actions.addOvertime()
    })
    await waitFor(() => {
      assertReady(result.current)
      expect(result.current.data.withOvertime).toBe(true)
    })
    const ready = result.current

    // Fill both Regular cells so its row tiles, and leave Overtime untouched:
    // it loaded as 0, so both cells are blank from the start. The untouched
    // Overtime row sends nothing; Regular tiles every workweek.
    act(() => {
      const { setValue } = ready.form.hookFormInternals.formMethods
      setValue('hours.job-1.Regular Hours.2024-01-01', '40')
      setValue('hours.job-1.Regular Hours.2024-01-08', '40')
    })
    await act(async () => {
      await ready.actions.onSubmit()
    })

    expect(updateResolver).toHaveBeenCalledTimes(1)
    const hourly = requireDefined(
      requireDefined(requireDefined(updateBody).employee_compensations[0]).hourly_compensations,
    )
    expect(hourly.map(line => line.name)).toEqual(['Regular Hours'])
    const regular = requireDefined(hourly.find(line => line.name === 'Regular Hours'))
    expect(regular.hours).toBe('80')
    expect(regular.breakdowns).toEqual([
      { start_date: '2024-01-01', end_date: '2024-01-07', hours: '40' },
      { start_date: '2024-01-08', end_date: '2024-01-14', hours: '40' },
    ])
  })

  it('coerces a cleared, previously-loaded workweek cell to 0 on submit', async () => {
    const prepare = {
      ...MULTI_WORKWEEK_PREPARE,
      employee_compensations: [
        {
          ...MULTI_WORKWEEK_PREPARE.employee_compensations[0],
          hourly_compensations: [
            {
              job_uuid: 'job-1',
              name: 'Regular Hours',
              hours: '80',
              flsa_status: 'Nonexempt',
              breakdowns: [
                { start_date: '2024-01-01', end_date: '2024-01-07', hours: '40' },
                { start_date: '2024-01-08', end_date: '2024-01-14', hours: '40' },
              ],
            },
            {
              job_uuid: 'job-1',
              name: 'Overtime',
              hours: '10',
              flsa_status: 'Nonexempt',
              breakdowns: [
                { start_date: '2024-01-01', end_date: '2024-01-07', hours: '6' },
                { start_date: '2024-01-08', end_date: '2024-01-14', hours: '4' },
              ],
            },
          ],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))
    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(prepare)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    // Overtime already has per-week breakdowns, so the form loads split.
    expect(result.current.data.withOvertime).toBe(true)
    const ready = result.current

    // Clear Overtime's second week, which loaded with a value (4). Regular and
    // Overtime week 1 keep their loaded values.
    act(() => {
      ready.form.hookFormInternals.formMethods.setValue('hours.job-1.Overtime.2024-01-08', '')
    })
    await act(async () => {
      await ready.actions.onSubmit()
    })

    expect(updateResolver).toHaveBeenCalledTimes(1)
    const hourly = requireDefined(
      requireDefined(requireDefined(updateBody).employee_compensations[0]).hourly_compensations,
    )
    const overtime = requireDefined(hourly.find(line => line.name === 'Overtime'))
    expect(overtime.hours).toBe('6')
    expect(overtime.breakdowns).toEqual([
      { start_date: '2024-01-01', end_date: '2024-01-07', hours: '6' },
      { start_date: '2024-01-08', end_date: '2024-01-14', hours: '0' },
    ])
  })

  it('defaults payment method to Check and hides the field when the employee has no direct deposit', async () => {
    server.use(getEmptyEmployeeBankAccounts)
    server.use(handlePayrollsPrepare(() => HttpResponse.json(SINGLE_WORKWEEK_PREPARE)))

    let updateBody = null as CapturedBody | null
    const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      updateBody = (await request.json()) as CapturedBody
      return HttpResponse.json(SINGLE_WORKWEEK_PREPARE)
    })
    server.use(handlePayrollsUpdate(updateResolver))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)
    expect(result.current.data.hasDirectDepositSetup).toBe(false)
    expect(result.current.form.Fields.paymentMethod).toBeUndefined()

    const ready = result.current
    await act(async () => {
      await ready.actions.onSubmit()
    })

    expect(
      requireDefined(requireDefined(updateBody).employee_compensations[0]).payment_method,
    ).toBe('Check')
  })

  it('exposes a live remaining time-off balance on each entry, and null for final-payout rows', async () => {
    server.use(
      handleGetEmployee(() =>
        HttpResponse.json({
          ...EMPLOYEE_RESPONSE,
          eligible_paid_time_off: [{ name: 'Vacation Hours', accrual_balance: '40' }],
        }),
      ),
    )
    // Dismissal payroll so the final-payout rows are present alongside time off.
    const prepare = {
      ...SINGLE_WORKWEEK_PREPARE,
      off_cycle: true,
      off_cycle_reason: 'Dismissed employee',
      employee_compensations: [
        {
          ...SINGLE_WORKWEEK_PREPARE.employee_compensations[0],
          paid_time_off: [{ name: 'Vacation Hours', hours: '0', approved_request_hours: '8' }],
        },
      ],
    }
    server.use(handlePayrollsPrepare(() => HttpResponse.json(prepare)))

    const { result } = renderPayrollEditEmployeeForm()
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    assertReady(result.current)

    expect(result.current.form.Fields.timeOff[0]).toMatchObject({
      name: 'Vacation Hours',
      remaining: 40,
      approvedRequestHours: 8,
    })
    expect(result.current.form.Fields.finalPayout?.[0]).toMatchObject({
      name: 'Vacation Hours',
      remaining: null,
    })
    expect(result.current.form.Fields.finalPayout?.[0]).not.toHaveProperty('approvedRequestHours')

    act(() => {
      assertReady(result.current)
      result.current.form.hookFormInternals.formMethods.setValue('timeOff.Vacation Hours', '8')
    })

    await waitFor(() => {
      assertReady(result.current)
      expect(requireDefined(result.current.form.Fields.timeOff[0]).remaining).toBe(32)
    })
  })
})
