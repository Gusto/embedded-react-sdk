import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PayScheduleForm } from './PayScheduleForm'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { useI18n } from '@/i18n'
import { getFixture } from '@/test/mocks/fixtures/getFixture'

const previewError = 'Anchor pay date is not achievable'

function PreviewForm() {
  useI18n('Company.PaySchedule')
  return (
    <PayScheduleForm
      companyId="company-1"
      onEvent={vi.fn()}
      defaultValues={{
        frequency: 'Every week',
        anchorPayDate: '2026-05-01',
        anchorEndOfPayPeriod: '2026-04-24',
      }}
    />
  )
}

describe('PayScheduleForm preview errors', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  it('clears the preview error when the pay date becomes incomplete', async () => {
    const user = userEvent.setup()
    const previewResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
      if (new URL(request.url).searchParams.get('anchor_pay_date') !== '2026-05-01') {
        return HttpResponse.json(
          await getFixture('get-v1-companies-company_id-pay_schedules-preview'),
        )
      }
      return HttpResponse.json(
        {
          errors: [
            {
              error_key: 'anchor_pay_date',
              category: 'invalid_attribute_value',
              message: previewError,
            },
          ],
        },
        { status: 422 },
      )
    })
    server.use(
      http.get(`${API_BASE_URL}/v1/companies/:company_id/payment_configs`, () =>
        HttpResponse.json({ payment_speed: '2-day', fast_payment_limit: '5000' }),
      ),
      http.get(`${API_BASE_URL}/v1/companies/:company_id/pay_schedules/preview`, previewResolver),
    )

    renderWithProviders(<PreviewForm />)

    await waitFor(() => {
      expect(screen.getAllByText(previewError).length).toBeGreaterThan(0)
    })
    const requestCount = previewResolver.mock.calls.length
    const payDate = screen.getByRole('group', { name: 'First pay date' })
    await user.click(within(payDate).getByRole('spinbutton', { name: /day/i }))
    await user.keyboard('{Backspace}{Tab}')

    await waitFor(() => {
      expect(screen.queryAllByText(previewError)).toHaveLength(0)
    })
    expect(previewResolver).toHaveBeenCalledTimes(requestCount)
    expect(screen.queryByRole('button', { name: /Preview/ })).not.toBeInTheDocument()
    expect(within(payDate).getByRole('spinbutton', { name: /month/i })).toHaveAttribute(
      'aria-valuenow',
      '5',
    )
    expect(within(payDate).getByRole('spinbutton', { name: /year/i })).toHaveAttribute(
      'aria-valuenow',
      '2026',
    )

    await user.click(within(payDate).getByRole('spinbutton', { name: /day/i }))
    await user.keyboard('8{Tab}')
    await waitFor(() => {
      expect(previewResolver).toHaveBeenCalledTimes(requestCount + 1)
    })
    expect(within(payDate).getByRole('spinbutton', { name: /day/i })).toHaveAttribute(
      'aria-valuenow',
      '8',
    )
    expect(screen.queryByRole('alert', { name: 'Pay Schedule Preview' })).not.toBeInTheDocument()
    expect(screen.queryAllByText(previewError)).toHaveLength(0)
    expect(previewResolver).toHaveBeenCalledTimes(requestCount + 1)
  })
})
