import { renderHook, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { usePayScheduleForm } from './usePayScheduleForm'
import type { UsePayScheduleFormResult } from './usePayScheduleForm'
import { getPayScheduleDayFields } from './payScheduleRequest'
import { createPayScheduleSchema, PayScheduleErrorCodes } from './payScheduleSchema'
import { API_VERSION } from '@/contexts/ApiProvider/apiVersion'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { getFixture } from '@/test/mocks/fixtures/getFixture'
import { API_BASE_URL } from '@/test/constants'

type ReadyResult = Extract<UsePayScheduleFormResult, { isLoading: false }>

function assertReady(hookResult: UsePayScheduleFormResult): asserts hookResult is ReadyResult {
  if (hookResult.isLoading) {
    throw new Error('Expected hook to be ready but it is still loading')
  }
}

function withLegacyPayrollCompensation({ children }: { children: React.ReactNode }) {
  return (
    <GustoTestProvider internalSettings={{ legacyPayrollCompensation: true }}>
      {children}
    </GustoTestProvider>
  )
}

function setupPaymentConfigsMock() {
  server.use(
    http.get(`${API_BASE_URL}/v1/companies/:company_uuid/payment_configs`, () => {
      return HttpResponse.json({
        payment_speed: '2-day',
        fast_payment_limit: '5000000',
      })
    }),
  )
}

describe('usePayScheduleForm', () => {
  let createRequestBody: Record<string, unknown> | null = null
  let updateRequestBody: Record<string, unknown> | null = null

  beforeEach(() => {
    vi.clearAllMocks()
    createRequestBody = null
    updateRequestBody = null
    setupApiTestMocks()
    setupPaymentConfigsMock()
  })

  it.each([undefined, 'schedule-1'])(
    'remains ready when payment configuration is unavailable (schedule %s)',
    async payScheduleId => {
      const message =
        'Non-embedded company is not eligible for payment configuration. This company has not completed migration to partner-managed payroll.'
      const paymentConfigsResolver = vi.fn<HttpResponseResolver>(({ request }) => {
        expect(request.headers.get('X-Gusto-API-Version')).toBe(API_VERSION)
        return HttpResponse.json(
          { errors: [{ error_key: 'base', category: 'invalid_attribute_value', message }] },
          { status: 422 },
        )
      })
      server.use(
        http.get(
          `${API_BASE_URL}/v1/companies/:company_uuid/payment_configs`,
          paymentConfigsResolver,
        ),
      )
      const { result } = renderHook(
        () => usePayScheduleForm({ companyId: 'company-123', payScheduleId }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
        expect(
          result.current.errorHandling.errors.some(error =>
            error.fieldErrors.some(field => field.message === message),
          ),
        ).toBe(true)
      })
      assertReady(result.current)
      expect(result.current.data.paymentSpeedDays).toBe(2)
      expect(result.current.status.mode).toBe(payScheduleId ? 'update' : 'create')
      expect(paymentConfigsResolver).toHaveBeenCalledTimes(1)
    },
  )

  describe('create mode', () => {
    beforeEach(() => {
      server.use(
        http.post(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules`, async ({ request }) => {
          createRequestBody = (await request.json()) as Record<string, unknown>
          const responseFixture = await getFixture('post-v1-companies-company_id-pay_schedules')
          return HttpResponse.json({ ...responseFixture, ...createRequestBody }, { status: 201 })
        }),
      )
    })

    it('returns ready state with create mode when no payScheduleId is provided', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      expect(readyResult.status.mode).toBe('create')
      expect(readyResult.data.paySchedule).toBeNull()
      expect(readyResult.form.Fields.CustomName).toBeDefined()
      expect(readyResult.form.Fields.Frequency).toBeDefined()
      expect(readyResult.form.Fields.AnchorPayDate).toBeDefined()
      expect(readyResult.form.Fields.AnchorEndOfPayPeriod).toBeDefined()
      // FirstPayPeriodPayDay/SecondPayPeriodPayDay are undefined for weekly (only shown for Monthly / Twice per month custom)
      expect(readyResult.form.Fields.FirstPayPeriodPayDay).toBeUndefined()
      expect(readyResult.form.Fields.SecondPayPeriodPayDay).toBeUndefined()
    })

    it('conditionally shows FirstPayPeriodPayDay for Monthly frequency', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: { frequency: 'Monthly' },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      assertReady(result.current)
      expect(result.current.form.Fields.FirstPayPeriodPayDay).toBeDefined()
      expect(result.current.form.Fields.SecondPayPeriodPayDay).toBeUndefined()
      expect(result.current.form.Fields.CustomTwicePerMonth).toBeUndefined()
    })

    it('creates a pay schedule with weekly frequency', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'Weekly Test',
              frequency: 'Every week',
              anchorPayDate: '2026-05-01',
              anchorEndOfPayPeriod: '2026-04-24',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(createRequestBody).not.toBeNull()
      expect(createRequestBody?.frequency).toBe('Every week')
      expect(createRequestBody?.anchor_pay_date).toBe('2026-05-01')
      expect(createRequestBody?.anchor_end_of_pay_period).toBe('2026-04-24')
      expect(createRequestBody?.custom_name).toBe('Weekly Test')
    })

    it('returns a create submit result on success', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'New Schedule',
              frequency: 'Every week',
              anchorPayDate: '2026-05-01',
              anchorEndOfPayPeriod: '2026-04-24',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      let submitResult: unknown
      await act(async () => {
        submitResult = await readyResult.actions.onSubmit()
      })

      expect(submitResult).toEqual(expect.objectContaining({ mode: 'create' }))
    })

    it('sends the explicit first pay day for monthly frequency', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'Monthly',
              frequency: 'Monthly',
              anchorPayDate: '2026-05-01',
              anchorEndOfPayPeriod: '2026-04-30',
              firstPayPeriodPayDay: 1,
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(createRequestBody).not.toBeNull()
      expect(createRequestBody?.frequency).toBe('Monthly')
      expect(createRequestBody?.first_pay_period_pay_day).toBe(1)
      expect(createRequestBody).not.toHaveProperty('day_1')
      expect(createRequestBody).not.toHaveProperty('day_2')
    })

    it('blocks submission when required fields are empty', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: '',
              frequency: 'Every week',
              anchorPayDate: '',
              anchorEndOfPayPeriod: '',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(createRequestBody).toBeNull()
    })

    it('exposes paymentSpeedDays from payment configs', async () => {
      const { result } = renderHook(() => usePayScheduleForm({ companyId: 'company-1' }), {
        wrapper: GustoTestProvider,
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      assertReady(result.current)
      expect(result.current.data.paymentSpeedDays).toBe(2)
    })

    it('sends workweekStartDay in the create request', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'Weekly Test',
              frequency: 'Every week',
              anchorPayDate: '2026-05-01',
              anchorEndOfPayPeriod: '2026-04-24',
              workweekStartDay: 'Monday',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(createRequestBody).not.toBeNull()
      expect(createRequestBody?.workweek_start_day).toBe('Monday')
    })

    it('hides Fields.WorkweekStartDay and omits it from the payload when legacyPayrollCompensation is on', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'Weekly Test',
              frequency: 'Every week',
              anchorPayDate: '2026-05-01',
              anchorEndOfPayPeriod: '2026-04-24',
              workweekStartDay: 'Monday',
            },
          }),
        { wrapper: withLegacyPayrollCompensation },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)
      expect(readyResult.form.Fields.WorkweekStartDay).toBeUndefined()

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(createRequestBody).not.toBeNull()
      expect(createRequestBody?.workweek_start_day).toBeUndefined()
    })

    it('does not require workweekStartDay to submit', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'Weekly Test',
              frequency: 'Every week',
              anchorPayDate: '2026-05-01',
              anchorEndOfPayPeriod: '2026-04-24',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)
      expect(readyResult.form.fieldsMetadata.workweekStartDay.isRequired).toBe(false)

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(createRequestBody).not.toBeNull()
      expect(createRequestBody?.workweek_start_day).toBeUndefined()
    })
  })

  describe('December schedule contracts', () => {
    it.each([
      { frequency: 'Monthly', expectFirstField: true, days: { first_pay_period_pay_day: 5 } },
      {
        frequency: 'Twice per month',
        expectFirstField: false,
        days: { first_pay_period_pay_day: 15, second_pay_period_pay_day: 31 },
      },
      {
        frequency: 'Twice per month',
        expectFirstField: true,
        days: {
          first_pay_period_pay_day: 5,
          second_pay_period_pay_day: 20,
          first_pay_period_end_day: 31,
          second_pay_period_end_day: 15,
        },
      },
    ])(
      'retains $frequency dates through load, preview and update: $days',
      async ({ frequency, days, expectFirstField }) => {
        const schedule = {
          uuid: 'schedule-1',
          version: 'schedule-version',
          custom_name: 'Existing schedule',
          frequency,
          anchor_pay_date: '2026-12-05',
          anchor_end_of_pay_period: '2026-11-30',
          ...days,
        }
        let updatedBody: unknown
        let previewParams: URLSearchParams | undefined
        const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
          updatedBody = await request.json()
          return HttpResponse.json(schedule)
        })
        const previewResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
          previewParams = new URL(request.url).searchParams
          return HttpResponse.json(
            await getFixture('get-v1-companies-company_id-pay_schedules-preview'),
          )
        })
        server.use(
          http.get(
            `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`,
            previewResolver,
          ),
          http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`, () =>
            HttpResponse.json(schedule),
          ),
          http.put(
            `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`,
            updateResolver,
          ),
        )
        const { result } = renderHook(
          () => usePayScheduleForm({ companyId: 'company-1', payScheduleId: 'schedule-1' }),
          { wrapper: GustoTestProvider },
        )
        await waitFor(() => {
          assertReady(result.current)
          expect(result.current.data.payPeriodPreview).toBeDefined()
          expect(previewResolver).toHaveBeenCalled()
        })
        assertReady(result.current)
        expect(result.current.form.Fields.FirstPayPeriodPayDay).toEqual(
          expectFirstField ? expect.any(Function) : undefined,
        )
        for (const [field, value] of Object.entries(days)) {
          expect(previewParams?.get(field)).toBe(String(value))
        }
        expect(previewParams?.get('pay_schedule_uuid')).toBe('schedule-1')
        expect(previewParams?.has('day_1')).toBe(false)
        expect(previewParams?.has('day_2')).toBe(false)
        await act(async () => {
          assertReady(result.current)
          await result.current.actions.onSubmit()
        })
        expect(updateResolver).toHaveBeenCalledTimes(1)
        expect(updatedBody).toMatchObject({ version: 'schedule-version', ...days })
        expect(updatedBody).not.toHaveProperty('day_1')
        expect(updatedBody).not.toHaveProperty('day_2')
        if (!('first_pay_period_end_day' in days)) {
          expect(previewParams?.has('first_pay_period_end_day')).toBe(false)
          expect(previewParams?.has('second_pay_period_end_day')).toBe(false)
          expect(updatedBody).not.toHaveProperty('first_pay_period_end_day')
          expect(updatedBody).not.toHaveProperty('second_pay_period_end_day')
        }
      },
    )

    it.each([
      { label: 'no strategy', strategy: '', first: NaN, second: NaN, expectedRequests: 0 },
      {
        label: 'custom missing second day',
        strategy: 'custom',
        first: 10,
        second: NaN,
        expectedRequests: 0,
      },
      {
        label: 'standard preset',
        strategy: '1st15th',
        first: NaN,
        second: NaN,
        expectedRequests: 1,
      },
    ])(
      'gates semimonthly previews for $label',
      async ({ strategy, first, second, expectedRequests }) => {
        const previewResolver = vi.fn<HttpResponseResolver>(async () =>
          HttpResponse.json(await getFixture('get-v1-companies-company_id-pay_schedules-preview')),
        )
        server.use(
          http.get(
            `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`,
            previewResolver,
          ),
        )
        const { result } = renderHook(
          () =>
            usePayScheduleForm({
              companyId: 'company-1',
              defaultValues: {
                customName: 'Schedule',
                frequency: 'Twice per month',
                anchorPayDate: '2026-12-15',
                anchorEndOfPayPeriod: '2026-12-14',
              },
            }),
          { wrapper: GustoTestProvider },
        )
        await waitFor(() => {
          assertReady(result.current)
        })
        act(() => {
          assertReady(result.current)
          const { setValue } = result.current.form.hookFormInternals.formMethods
          setValue('customTwicePerMonth', strategy)
          setValue('firstPayPeriodPayDay', first)
          setValue('secondPayPeriodPayDay', second)
        })
        if (expectedRequests)
          await waitFor(() => {
            expect(previewResolver).toHaveBeenCalledTimes(expectedRequests)
          })
        else expect(previewResolver).not.toHaveBeenCalled()
        if (strategy === '1st15th') {
          const request = previewResolver.mock.calls[0]?.[0].request
          expect(request).toBeDefined()
          const params = new URL(request?.url ?? '').searchParams
          expect(params.get('first_pay_period_pay_day')).toBe('15')
          expect(params.get('second_pay_period_pay_day')).toBe('31')
        }
      },
    )

    it.each(['Every week', 'Monthly'] as const)(
      'drops stale flexible fields when switching to %s',
      async frequency => {
        const schedule = {
          uuid: 'schedule-1',
          version: 'v1',
          custom_name: 'Flexible',
          frequency: 'Twice per month',
          anchor_pay_date: '2026-12-05',
          anchor_end_of_pay_period: '2026-11-30',
          first_pay_period_pay_day: 5,
          second_pay_period_pay_day: 20,
          first_pay_period_end_day: 31,
          second_pay_period_end_day: 15,
        }
        const previews: URLSearchParams[] = []
        let body: unknown
        const previewResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
          previews.push(new URL(request.url).searchParams)
          return HttpResponse.json(
            await getFixture('get-v1-companies-company_id-pay_schedules-preview'),
          )
        })
        const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
          body = await request.json()
          return HttpResponse.json(schedule)
        })
        server.use(
          http.get(
            `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`,
            previewResolver,
          ),
          http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`, () =>
            HttpResponse.json(schedule),
          ),
          http.put(
            `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`,
            updateResolver,
          ),
        )
        const { result } = renderHook(
          () => usePayScheduleForm({ companyId: 'company-1', payScheduleId: 'schedule-1' }),
          { wrapper: GustoTestProvider },
        )
        await waitFor(() => {
          assertReady(result.current)
          expect(previewResolver).toHaveBeenCalledTimes(1)
        })
        act(() => {
          assertReady(result.current)
          result.current.form.hookFormInternals.formMethods.setValue('frequency', frequency)
        })
        await waitFor(() => {
          expect(previewResolver).toHaveBeenCalledTimes(2)
        })
        await act(async () => {
          assertReady(result.current)
          await result.current.actions.onSubmit()
        })
        expect(updateResolver).toHaveBeenCalledTimes(1)
        const params = previews[1]
        for (const key of [
          'second_pay_period_pay_day',
          'first_pay_period_end_day',
          'second_pay_period_end_day',
        ]) {
          expect(params?.has(key)).toBe(false)
          expect(body).not.toHaveProperty(key)
        }
        if (frequency === 'Every week') {
          expect(params?.has('first_pay_period_pay_day')).toBe(false)
          expect(body).not.toHaveProperty('first_pay_period_pay_day')
        } else {
          expect(params?.get('first_pay_period_pay_day')).toBe('5')
          expect(body).toHaveProperty('first_pay_period_pay_day', 5)
        }
      },
    )

    it('omits unspecified anchors from partial updates', async () => {
      const schedule = {
        uuid: 'schedule-1',
        version: 'v1',
        custom_name: 'Weekly',
        frequency: 'Every week',
        anchor_pay_date: '2026-12-11',
        anchor_end_of_pay_period: '2026-12-04',
      }
      let body: unknown
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(schedule)
      })
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`, () =>
          HttpResponse.json(schedule),
        ),
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`,
          updateResolver,
        ),
      )
      const { result } = renderHook(
        () => usePayScheduleForm({ companyId: 'company-1', payScheduleId: 'schedule-1' }),
        { wrapper: GustoTestProvider },
      )
      await waitFor(() => {
        assertReady(result.current)
      })
      act(() => {
        assertReady(result.current)
        const { setValue } = result.current.form.hookFormInternals.formMethods
        setValue('anchorPayDate', null)
        setValue('anchorEndOfPayPeriod', null)
      })
      await act(async () => {
        assertReady(result.current)
        await result.current.actions.onSubmit()
      })
      expect(updateResolver).toHaveBeenCalledTimes(1)
      expect(body).not.toHaveProperty('anchor_pay_date')
      expect(body).not.toHaveProperty('anchor_end_of_pay_period')
    })

    it.each([
      { first: 15, second: 31, endDays: {} },
      { first: 5, second: 20, endDays: { firstPayPeriodEndDay: 31, secondPayPeriodEndDay: 15 } },
    ])(
      'creates preset or explicit flexible days: $first/$second',
      async ({ first, second, endDays }) => {
        let body: unknown
        const createResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
          body = await request.json()
          return HttpResponse.json(await getFixture('post-v1-companies-company_id-pay_schedules'), {
            status: 201,
          })
        })
        server.use(
          http.post(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules`, createResolver),
        )
        const { result } = renderHook(
          () =>
            usePayScheduleForm({
              companyId: 'company-1',
              defaultValues: {
                customName: 'Schedule',
                frequency: 'Twice per month',
                firstPayPeriodPayDay: first,
                secondPayPeriodPayDay: second,
                anchorPayDate: '2026-12-15',
                anchorEndOfPayPeriod: '2026-12-14',
                ...endDays,
              },
            }),
          { wrapper: GustoTestProvider },
        )
        await waitFor(() => {
          assertReady(result.current)
        })
        await act(async () => {
          assertReady(result.current)
          await result.current.actions.onSubmit()
        })
        expect(createResolver).toHaveBeenCalledTimes(1)
        expect(body).toHaveProperty('first_pay_period_pay_day', first)
        expect(body).toHaveProperty('second_pay_period_pay_day', second)
        if (endDays.firstPayPeriodEndDay) {
          expect(body).toHaveProperty('first_pay_period_end_day', 31)
          expect(body).toHaveProperty('second_pay_period_end_day', 15)
        } else {
          expect(body).not.toHaveProperty('first_pay_period_end_day')
          expect(body).not.toHaveProperty('second_pay_period_end_day')
        }
      },
    )

    it('creates a semimonthly schedule using only explicit pay-day fields', async () => {
      let body: unknown
      const createResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(await getFixture('post-v1-companies-company_id-pay_schedules'), {
          status: 201,
        })
      })
      server.use(
        http.post(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules`, createResolver),
      )
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              customName: 'Semimonthly',
              frequency: 'Twice per month',
              firstPayPeriodPayDay: 10,
              secondPayPeriodPayDay: 25,
              anchorPayDate: '2026-12-10',
              anchorEndOfPayPeriod: '2026-12-05',
            },
          }),
        { wrapper: GustoTestProvider },
      )
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      await act(async () => {
        assertReady(result.current)
        await result.current.actions.onSubmit()
      })
      expect(createResolver).toHaveBeenCalledTimes(1)
      expect(body).toMatchObject({ first_pay_period_pay_day: 10, second_pay_period_pay_day: 25 })
      expect(body).not.toHaveProperty('day_1')
      expect(body).not.toHaveProperty('day_2')
      expect(body).not.toHaveProperty('first_pay_period_end_day')
      expect(body).not.toHaveProperty('second_pay_period_end_day')
    })
  })

  describe('update mode', () => {
    beforeEach(() => {
      server.use(
        http.get(
          `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:pay_schedule_id`,
          async () => {
            const fixture = await getFixture('get-v1-companies-company_id-pay_schedules')
            return HttpResponse.json(fixture.paySchedules[0])
          },
        ),
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`,
          async ({ request }) => {
            updateRequestBody = (await request.json()) as Record<string, unknown>
            const fixture = await getFixture(
              'put-v1-companies-company_id-pay_schedules-pay_schedule_id',
            )
            return HttpResponse.json({ ...fixture, ...updateRequestBody })
          },
        ),
      )
    })

    it('returns ready state with update mode when payScheduleId is provided', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            payScheduleId: 'schedule-1',
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      expect(readyResult.status.mode).toBe('update')
      expect(readyResult.data.paySchedule).not.toBeNull()
    })

    it('pre-populates form with existing schedule data', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            payScheduleId: 'schedule-1',
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      assertReady(result.current)
      const schedule = result.current.data.paySchedule
      expect(schedule?.frequency).toBe('Every week')
      expect(schedule?.customName).toBe('Weekly Schedule')
    })

    it('updates a pay schedule and sends version', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            payScheduleId: 'schedule-1',
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(updateRequestBody).not.toBeNull()
      expect(updateRequestBody?.version).toBeDefined()
    })

    it('returns an update submit result on success', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            payScheduleId: 'schedule-1',
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)

      let submitResult: unknown
      await act(async () => {
        submitResult = await readyResult.actions.onSubmit()
      })

      expect(submitResult).toEqual(expect.objectContaining({ mode: 'update' }))
    })

    it('updates a legacy schedule with no workweekStartDay set without blocking submission', async () => {
      // Fixture schedule-1 has no workweek_start_day key at all (pre-dates the field).
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            payScheduleId: 'schedule-1',
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      const readyResult = result.current
      assertReady(readyResult)
      expect(readyResult.data.paySchedule?.workweekStartDay).toBeFalsy()

      await act(async () => {
        await readyResult.actions.onSubmit()
      })

      expect(updateRequestBody).not.toBeNull()
      expect(updateRequestBody?.workweek_start_day).toBeUndefined()
    })
  })

  describe('pay period preview', () => {
    const REJECTED_ANCHOR = '2026-05-01'
    const UNCHANGED_PAST_ANCHOR = '2020-01-10'

    const previewResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      const params = new URL(request.url).searchParams
      const anchorPayDate = params.get('anchor_pay_date')
      if (
        anchorPayDate === REJECTED_ANCHOR ||
        (anchorPayDate === UNCHANGED_PAST_ANCHOR && !params.get('pay_schedule_uuid'))
      ) {
        return HttpResponse.json(
          {
            errors: [
              {
                error_key: 'anchor_pay_date',
                category: 'invalid_attribute_value',
                message: 'anchor_pay_date cannot be used to generate pay periods',
              },
            ],
          },
          { status: 422 },
        )
      }
      return HttpResponse.json(
        await getFixture('get-v1-companies-company_id-pay_schedules-preview'),
      )
    })

    function previewRequestParams(callIndex = 0) {
      const call = previewResolver.mock.calls[callIndex]
      if (!call) throw new Error(`No preview request at index ${callIndex}`)
      return new URL(call[0].request.url).searchParams
    }

    beforeEach(() => {
      previewResolver.mockClear()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_uuid/payment_configs`, () =>
          HttpResponse.json({ payment_speed: '2-day', fast_payment_limit: '5000' }),
        ),
        http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`, previewResolver),
        http.get(
          `${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:pay_schedule_id`,
          async () => {
            const fixture = await getFixture('get-v1-companies-company_id-pay_schedules')
            return HttpResponse.json({
              ...fixture.paySchedules[0],
              anchor_pay_date: UNCHANGED_PAST_ANCHOR,
              anchor_end_of_pay_period: '2020-01-03',
            })
          },
        ),
      )
    })

    it('preserves an unchanged past anchor by sending the existing schedule uuid', async () => {
      const { result } = renderHook(
        () => usePayScheduleForm({ companyId: 'company-1', payScheduleId: 'schedule-1' }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(previewResolver).toHaveBeenCalled()
      })

      assertReady(result.current)
      expect(previewRequestParams().get('pay_schedule_uuid')).toBe(
        result.current.data.paySchedule?.uuid,
      )
      expect(previewRequestParams().get('anchor_pay_date')).toBe(UNCHANGED_PAST_ANCHOR)
      await waitFor(() => {
        assertReady(result.current)
        expect(result.current.data.payPeriodPreview).not.toBeNull()
        expect(result.current.errorHandling.errors).toEqual([])
      })
    })

    it('omits the schedule uuid from the preview request in create mode', async () => {
      renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              frequency: 'Every week',
              anchorPayDate: '2026-05-08',
              anchorEndOfPayPeriod: '2026-05-01',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(previewResolver).toHaveBeenCalled()
      })

      expect(previewRequestParams().has('pay_schedule_uuid')).toBe(false)
    })

    it('surfaces a rejected preview and recovers once the anchor date is corrected', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              frequency: 'Every week',
              anchorPayDate: REJECTED_ANCHOR,
              anchorEndOfPayPeriod: '2026-04-24',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        assertReady(result.current)
        expect(result.current.errorHandling.errors).toHaveLength(1)
      })
      assertReady(result.current)
      expect(result.current.errorHandling.errors[0]).toMatchObject({
        category: 'api_error',
        httpStatus: 422,
        fieldErrors: [
          expect.objectContaining({
            message: expect.stringContaining('cannot be used to generate pay periods'),
          }),
        ],
      })

      act(() => {
        assertReady(result.current)
        result.current.form.hookFormInternals.formMethods.setValue('anchorPayDate', '2026-05-08')
      })

      await waitFor(() => {
        assertReady(result.current)
        expect(result.current.data.payPeriodPreview).not.toBeNull()
      })
      expect(result.current.errorHandling.errors).toEqual([])
    })

    it('hides a rejected preview while a required monthly day is incomplete', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              frequency: 'Monthly',
              anchorPayDate: REJECTED_ANCHOR,
              anchorEndOfPayPeriod: '2026-04-24',
              firstPayPeriodPayDay: 1,
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        assertReady(result.current)
        expect(result.current.errorHandling.errors).toHaveLength(1)
      })
      const requestCount = previewResolver.mock.calls.length
      act(() => {
        assertReady(result.current)
        result.current.form.hookFormInternals.formMethods.setValue('firstPayPeriodPayDay', NaN)
      })

      await waitFor(() => {
        assertReady(result.current)
        expect(result.current.errorHandling.errors).toEqual([])
      })
      expect(previewResolver).toHaveBeenCalledTimes(requestCount)
    })

    it('waits for the day fields before previewing a monthly schedule', async () => {
      const { result } = renderHook(
        () =>
          usePayScheduleForm({
            companyId: 'company-1',
            defaultValues: {
              frequency: 'Monthly',
              anchorPayDate: '2026-05-31',
              anchorEndOfPayPeriod: '2026-05-31',
            },
          }),
        { wrapper: GustoTestProvider },
      )

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      assertReady(result.current)
      expect(result.current.errorHandling.errors).toEqual([])
      expect(previewResolver).not.toHaveBeenCalled()

      act(() => {
        assertReady(result.current)
        result.current.form.hookFormInternals.formMethods.setValue('firstPayPeriodPayDay', 31)
      })

      await waitFor(() => {
        expect(previewResolver).toHaveBeenCalledTimes(1)
      })
    })
  })
})

// ── Schema-level tests ──────────────────────────────────────────────────

const VALID_FORM_DATA = {
  customName: 'Test Schedule',
  frequency: 'Every week' as const,
  customTwicePerMonth: '',
  anchorPayDate: '2026-05-01',
  anchorEndOfPayPeriod: '2026-04-24',
  firstPayPeriodPayDay: 0,
  secondPayPeriodPayDay: 0,
  firstPayPeriodEndDay: 0,
  secondPayPeriodEndDay: 0,
}

function getFieldErrors(
  result: ReturnType<ReturnType<typeof createPayScheduleSchema>[0]['safeParse']>,
) {
  if (result.success) return {}
  const errors: Record<string, string[]> = {}
  for (const issue of result.error.issues) {
    const path = issue.path.join('.')
    if (!errors[path]) errors[path] = []
    errors[path].push(issue.message)
  }
  return errors
}

describe('createPayScheduleSchema', () => {
  it('validates a basic weekly schedule', () => {
    const [schema] = createPayScheduleSchema({ mode: 'create' })
    const result = schema.safeParse(VALID_FORM_DATA)
    expect(result.success).toBe(true)
  })

  it('requires anchorPayDate', () => {
    const [schema] = createPayScheduleSchema({ mode: 'create' })
    const result = schema.safeParse({ ...VALID_FORM_DATA, anchorPayDate: null })
    const errors = getFieldErrors(result)
    expect(errors.anchorPayDate).toBeDefined()
  })

  it('requires anchorEndOfPayPeriod', () => {
    const [schema] = createPayScheduleSchema({ mode: 'create' })
    const result = schema.safeParse({ ...VALID_FORM_DATA, anchorEndOfPayPeriod: null })
    const errors = getFieldErrors(result)
    expect(errors.anchorEndOfPayPeriod).toBeDefined()
  })

  it('does not require workweekStartDay', () => {
    const [schema] = createPayScheduleSchema({ mode: 'create' })
    const result = schema.safeParse({ ...VALID_FORM_DATA, workweekStartDay: null })
    expect(result.success).toBe(true)
  })

  it('accepts a valid workweekStartDay value', () => {
    const [schema] = createPayScheduleSchema({ mode: 'create' })
    const result = schema.safeParse({ ...VALID_FORM_DATA, workweekStartDay: 'Wednesday' })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid workweekStartDay value', () => {
    const [schema] = createPayScheduleSchema({ mode: 'create' })
    const result = schema.safeParse({ ...VALID_FORM_DATA, workweekStartDay: 'Someday' })
    expect(result.success).toBe(false)
  })

  describe('firstPayPeriodPayDay/secondPayPeriodPayDay conditional requirements', () => {
    it('requires firstPayPeriodPayDay for Monthly frequency', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Monthly',
        firstPayPeriodPayDay: 0,
      })
      const errors = getFieldErrors(result)
      expect(errors.firstPayPeriodPayDay).toContain(PayScheduleErrorCodes.REQUIRED)
    })

    it('does not require firstPayPeriodPayDay for weekly frequencies', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Every week',
        firstPayPeriodPayDay: 0,
      })
      expect(result.success).toBe(true)
    })

    it('requires firstPayPeriodPayDay and secondPayPeriodPayDay for Twice per month custom', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Twice per month',
        customTwicePerMonth: 'custom',
        firstPayPeriodPayDay: 0,
        secondPayPeriodPayDay: 0,
      })
      const errors = getFieldErrors(result)
      expect(errors.firstPayPeriodPayDay).toContain(PayScheduleErrorCodes.REQUIRED)
      expect(errors.secondPayPeriodPayDay).toContain(PayScheduleErrorCodes.REQUIRED)
    })

    it('does not require firstPayPeriodPayDay/secondPayPeriodPayDay for Twice per month 1st15th preset', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Twice per month',
        customTwicePerMonth: '1st15th',
        firstPayPeriodPayDay: 0,
        secondPayPeriodPayDay: 0,
      })
      expect(result.success).toBe(true)
    })

    it('requires customTwicePerMonth for Twice per month, without leaking firstPayPeriodPayDay/secondPayPeriodPayDay errors', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Twice per month',
        customTwicePerMonth: '',
        firstPayPeriodPayDay: 0,
        secondPayPeriodPayDay: 0,
      })
      const errors = getFieldErrors(result)
      expect(errors.customTwicePerMonth).toContain(PayScheduleErrorCodes.REQUIRED)
      // firstPayPeriodPayDay/secondPayPeriodPayDay stay unflagged until 'custom' is chosen — the actionable error
      // is on the visible radio, not the hidden day fields.
      expect(errors.firstPayPeriodPayDay).toBeUndefined()
      expect(errors.secondPayPeriodPayDay).toBeUndefined()
    })

    it('does not require customTwicePerMonth for non-twice-per-month frequencies', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Every week',
        customTwicePerMonth: '',
      })
      expect(result.success).toBe(true)
    })

    it('produces DAY_RANGE error for firstPayPeriodPayDay > 31', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Monthly',
        firstPayPeriodPayDay: 32,
      })
      const errors = getFieldErrors(result)
      expect(errors.firstPayPeriodPayDay).toContain(PayScheduleErrorCodes.DAY_RANGE)
    })

    it('produces DAY_RANGE error for secondPayPeriodPayDay > 31', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Twice per month',
        customTwicePerMonth: 'custom',
        firstPayPeriodPayDay: 10,
        secondPayPeriodPayDay: 32,
      })
      const errors = getFieldErrors(result)
      expect(errors.secondPayPeriodPayDay).toContain(PayScheduleErrorCodes.DAY_RANGE)
    })

    it('accepts valid day values', () => {
      const [schema] = createPayScheduleSchema({ mode: 'create' })
      const result = schema.safeParse({
        ...VALID_FORM_DATA,
        frequency: 'Twice per month',
        customTwicePerMonth: 'custom',
        firstPayPeriodPayDay: 10,
        secondPayPeriodPayDay: 25,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('fieldsMetadata', () => {
    it('reports firstPayPeriodPayDay as required for Monthly', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({ mode: 'create' })
      const metadata = getFieldsMetadata({ frequency: 'Monthly', customTwicePerMonth: '' })
      expect(metadata.firstPayPeriodPayDay.isRequired).toBe(true)
      expect(metadata.secondPayPeriodPayDay.isRequired).toBe(false)
    })

    it('reports firstPayPeriodPayDay and secondPayPeriodPayDay as required for Twice per month custom', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({ mode: 'create' })
      const metadata = getFieldsMetadata({
        frequency: 'Twice per month',
        customTwicePerMonth: 'custom',
      })
      expect(metadata.firstPayPeriodPayDay.isRequired).toBe(true)
      expect(metadata.secondPayPeriodPayDay.isRequired).toBe(true)
    })

    it('reports firstPayPeriodPayDay and secondPayPeriodPayDay as not required for Twice per month 1st15th', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({ mode: 'create' })
      const metadata = getFieldsMetadata({
        frequency: 'Twice per month',
        customTwicePerMonth: '1st15th',
      })
      expect(metadata.firstPayPeriodPayDay.isRequired).toBe(false)
      expect(metadata.secondPayPeriodPayDay.isRequired).toBe(false)
    })

    it('reports firstPayPeriodPayDay and secondPayPeriodPayDay as not required for weekly', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({ mode: 'create' })
      const metadata = getFieldsMetadata({ frequency: 'Every week', customTwicePerMonth: '' })
      expect(metadata.firstPayPeriodPayDay.isRequired).toBe(false)
      expect(metadata.secondPayPeriodPayDay.isRequired).toBe(false)
    })

    it('reports customTwicePerMonth as required for Twice per month', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({ mode: 'create' })
      const metadata = getFieldsMetadata({ frequency: 'Twice per month', customTwicePerMonth: '' })
      expect(metadata.customTwicePerMonth.isRequired).toBe(true)
    })

    it('reports customTwicePerMonth as not required for other frequencies', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({ mode: 'create' })
      const metadata = getFieldsMetadata({ frequency: 'Every week', customTwicePerMonth: '' })
      expect(metadata.customTwicePerMonth.isRequired).toBe(false)
    })
  })

  describe('optionalFieldsToRequire', () => {
    it('makes customTwicePerMonth required when specified', () => {
      const [schema] = createPayScheduleSchema({
        mode: 'create',
        optionalFieldsToRequire: { create: ['customTwicePerMonth'] },
      })
      const result = schema.safeParse({ ...VALID_FORM_DATA, customTwicePerMonth: '' })
      expect(result.success).toBe(false)
    })

    it('metadata reflects partner override', () => {
      const [, { getFieldsMetadata }] = createPayScheduleSchema({
        mode: 'create',
        optionalFieldsToRequire: { create: ['customTwicePerMonth'] },
      })
      const metadata = getFieldsMetadata()
      expect(metadata.customTwicePerMonth.isRequired).toBe(true)
    })
  })
})

describe('period-end pass-through validation', () => {
  it.each(['firstPayPeriodEndDay', 'secondPayPeriodEndDay'] as const)(
    'validates %s without treating an empty sentinel as a wire day',
    field => {
      const [schema] = createPayScheduleSchema()
      for (const value of [-1, 32, 1.5])
        expect(schema.safeParse({ ...VALID_FORM_DATA, [field]: value }).success).toBe(false)
      for (const value of [1, 31])
        expect(schema.safeParse({ ...VALID_FORM_DATA, [field]: value }).success).toBe(true)
      for (const value of [0, NaN]) {
        const result = schema.safeParse({ ...VALID_FORM_DATA, [field]: value })
        expect(result.success).toBe(true)
        if (result.success) expect(getPayScheduleDayFields(result.data)[field]).toBeUndefined()
      }
    },
  )
})
