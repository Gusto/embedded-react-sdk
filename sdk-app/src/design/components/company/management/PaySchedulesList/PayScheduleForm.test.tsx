import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { beforeEach, expect, it, vi } from 'vitest'
import { PayScheduleForm } from './PayScheduleForm'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { getFixture } from '@/test/mocks/fixtures/getFixture'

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

beforeEach(() => {
  setupApiTestMocks()
})

it('omits hidden days from preview and update after switching a flexible schedule to weekly', async () => {
  const user = userEvent.setup()
  const previews: URLSearchParams[] = []
  let body: unknown
  const previewResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
    previews.push(new URL(request.url).searchParams)
    return HttpResponse.json(await getFixture('get-v1-companies-company_id-pay_schedules-preview'))
  })
  const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
    body = await request.json()
    return HttpResponse.json(schedule)
  })
  server.use(
    http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`, previewResolver),
    http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`, () =>
      HttpResponse.json(schedule),
    ),
    http.put(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`, updateResolver),
  )
  renderWithProviders(
    <PayScheduleForm
      companyId="company-1"
      payScheduleId="schedule-1"
      onSaved={vi.fn()}
      onCancel={vi.fn()}
    />,
  )
  await waitFor(() => {
    expect(previewResolver).toHaveBeenCalledTimes(1)
  })
  await user.click(screen.getByRole('button', { name: /Frequency$/ }))
  await user.click(screen.getByRole('option', { name: 'Every week' }))
  await waitFor(() => {
    expect(previewResolver).toHaveBeenCalledTimes(2)
  })
  await user.click(screen.getByRole('button', { name: /Save/ }))
  await waitFor(() => {
    expect(updateResolver).toHaveBeenCalledTimes(1)
  })
  for (const key of [
    'first_pay_period_pay_day',
    'second_pay_period_pay_day',
    'first_pay_period_end_day',
    'second_pay_period_end_day',
  ]) {
    expect(previews[1]?.has(key)).toBe(false)
    expect(body).not.toHaveProperty(key)
  }
})

it('waits for a semimonthly strategy and sends one complete preset preview', async () => {
  const user = userEvent.setup()
  const previews: URLSearchParams[] = []
  const previewResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
    previews.push(new URL(request.url).searchParams)
    return HttpResponse.json(await getFixture('get-v1-companies-company_id-pay_schedules-preview'))
  })
  server.use(
    http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`, previewResolver),
    http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/:schedule_id`, () =>
      HttpResponse.json({
        ...schedule,
        frequency: 'Every week',
        first_pay_period_pay_day: null,
        second_pay_period_pay_day: null,
        first_pay_period_end_day: null,
        second_pay_period_end_day: null,
      }),
    ),
  )
  renderWithProviders(
    <PayScheduleForm
      companyId="company-1"
      payScheduleId="schedule-1"
      onSaved={vi.fn()}
      onCancel={vi.fn()}
    />,
  )
  await waitFor(() => {
    expect(previewResolver).toHaveBeenCalledTimes(1)
  })
  await user.click(screen.getByRole('button', { name: /Frequency$/ }))
  await user.click(screen.getByRole('option', { name: 'Twice per month' }))
  expect(previewResolver).toHaveBeenCalledTimes(1)
  await user.click(screen.getByRole('button', { name: /Frequency options/ }))
  await user.click(screen.getByRole('option', { name: '15th and Last day of the month' }))
  await waitFor(() => {
    expect(previewResolver).toHaveBeenCalledTimes(2)
  })
  expect(previews[1]?.get('first_pay_period_pay_day')).toBe('15')
  expect(previews[1]?.get('second_pay_period_pay_day')).toBe('31')
})
