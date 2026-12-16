import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { useTaxPaymentsGetTaxPayments } from '@gusto/embedded-api/react-query/taxPaymentsGetTaxPayments'
import { UnprocessableEntityError } from '@gusto/embedded-api/models/errors/unprocessableentityerror'
import { TaxPaymentsFlow } from './TaxPaymentsFlow'
import { API_VERSION } from '@/contexts/ApiProvider/apiVersion'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { componentEvents } from '@/shared/constants'
import {
  handleGetTaxPayment,
  handleGetTaxPayments,
  mockTaxPaymentWithLineItems,
  mockFederalTaxPayment,
} from '@/test/mocks/apis/tax_payments'
import { handleGetPayrolls, handleGetPayroll } from '@/test/mocks/apis/payrolls'

const enabledFlag = { unstableFeatures: { taxPayments: true } }

const payrollListResponse = [
  {
    payroll_uuid: 'payroll-1',
    company_uuid: 'company-123',
    pay_period: { start_date: '2026-08-22', end_date: '2026-09-04' },
  },
]

describe('TaxPaymentsFlow', () => {
  const onEvent = vi.fn()
  const user = userEvent.setup()

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 2))
    setupApiTestMocks()
    onEvent.mockClear()
    server.use(handleGetPayrolls(() => HttpResponse.json(payrollListResponse)))
  })

  it('lists tax payments and flags overdue ones', async () => {
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    expect(await screen.findByRole('heading', { name: 'Tax payments' })).toBeInTheDocument()
    expect(
      screen.getByText('1 tax payment is overdue and may require immediate attention.'),
    ).toBeInTheDocument()

    const table = within(screen.getByRole('grid', { name: 'Tax payments' }))
    expect(table.getByText('Internal Revenue Service')).toBeInTheDocument()
    expect(table.getByText('State · CA')).toBeInTheDocument()
    expect(table.getByText('Scheduled')).toBeInTheDocument()
    expect(table.getByText('Overdue')).toBeInTheDocument()
    expect(table.getByText('$14,661.36')).toBeInTheDocument()
  })

  it('requests a single sorted page of tax payments', async () => {
    let listUrl: URL | null = null
    const listResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      listUrl = new URL(request.url)
      return HttpResponse.json([], { headers: { 'x-total-count': '0', 'x-total-pages': '1' } })
    })
    server.use(handleGetTaxPayments(listResolver))

    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    expect(await screen.findByText('No tax payments yet')).toBeInTheDocument()
    expect(listResolver).toHaveBeenCalledTimes(1)
    expect(listUrl!.searchParams.get('per')).toBe('100')
    expect(listUrl!.searchParams.get('sort_by')).toBe('due_date:desc')
    expect(listUrl!.searchParams.get('page')).toBe('1')
  })

  it('filters by search query', async () => {
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    await user.type(await screen.findByRole('searchbox'), 'internal')

    await waitFor(() => {
      expect(
        screen
          .getAllByRole('button', { name: /^View .* tax payment$/ })
          .map(button => button.getAttribute('aria-label')),
      ).toEqual(['View Internal Revenue Service tax payment'])
    })
  })

  // Narrowing a filter and then widening it again has to round-trip: the "all" entries previously
  // used an empty-string value, which the select treated as "no selection" and never emitted.
  it('can filter by jurisdiction and then return to all jurisdictions', async () => {
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    const rowAgencies = () =>
      screen
        .getAllByRole('button', { name: /^View .* tax payment$/ })
        .map(button => button.getAttribute('aria-label'))

    expect(await screen.findByRole('heading', { name: 'Tax payments' })).toBeInTheDocument()
    expect(rowAgencies()).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: /Jurisdiction/ }))
    await user.click(await screen.findByRole('option', { name: 'Federal (US)' }))

    await waitFor(() => {
      expect(rowAgencies()).toEqual(['View Internal Revenue Service tax payment'])
    })

    await user.click(screen.getByRole('button', { name: /Jurisdiction/ }))
    await user.click(await screen.findByRole('option', { name: 'All jurisdictions' }))

    await waitFor(() => {
      expect(rowAgencies()).toHaveLength(2)
    })
  })

  it('shows the empty state when the company has no tax payments', async () => {
    server.use(
      handleGetTaxPayments(() =>
        HttpResponse.json([], { headers: { 'x-total-count': '0', 'x-total-pages': '0' } }),
      ),
    )

    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    expect(await screen.findByText('No tax payments yet')).toBeInTheDocument()
  })

  it('opens a payment, shows its liabilities by pay period, and returns to the list', async () => {
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    await user.click(
      await screen.findByRole('button', { name: 'View Internal Revenue Service tax payment' }),
    )

    expect(onEvent).toHaveBeenCalledWith(componentEvents.TAX_PAYMENT_VIEW, {
      taxPaymentId: 'tax-payment-federal',
    })
    expect(await screen.findByRole('heading', { name: 'Payment details' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tax liabilities' })).toBeInTheDocument()
    expect(screen.getByText('Federal income tax')).toBeInTheDocument()
    expect(screen.getAllByText('Aug 22–Sep 4, 2026')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Back to tax payments' }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.TAX_PAYMENT_BACK, undefined)
    expect(await screen.findByRole('heading', { name: 'Tax payments' })).toBeInTheDocument()
  })

  // The shared afterEach axe pass disables `heading-order` for every integration test, since an
  // embedded component legitimately starts at h2. These assert the levels within this flow are
  // still contiguous, which that blanket exemption would otherwise hide.
  it('keeps a contiguous heading order on the list', async () => {
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    expect(await screen.findByRole('heading', { name: 'Tax payments' })).toBeInTheDocument()
    await expectNoAxeViolations(document.body, {
      isIntegrationTest: true,
      rules: { 'heading-order': { enabled: true } },
    })
  })

  it('keeps a contiguous heading order on the detail view', async () => {
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    await user.click(
      await screen.findByRole('button', { name: 'View Internal Revenue Service tax payment' }),
    )

    expect(await screen.findByRole('heading', { name: 'Internal Revenue Service' })).toHaveProperty(
      'tagName',
      'H2',
    )
    expect(screen.getByRole('heading', { name: 'Payment details' })).toHaveProperty('tagName', 'H3')
    expect(screen.getByRole('heading', { name: 'Tax liabilities' })).toHaveProperty('tagName', 'H3')
    await expectNoAxeViolations(document.body, {
      isIntegrationTest: true,
      rules: { 'heading-order': { enabled: true } },
    })
  })

  // An annual tax period padded on both ends exceeds two limits the payrolls endpoint enforces --
  // a 367-day maximum span and an end_date no more than 93 days out -- which produced a 422 that
  // took down the whole detail view.
  it('keeps the payroll lookup window inside the API limits for an annual tax period', async () => {
    let payrollsUrl: URL | null = null
    server.use(
      handleGetTaxPayment(() =>
        HttpResponse.json({
          ...mockTaxPaymentWithLineItems,
          period_start: '2026-01-01',
          period_end: '2026-12-31',
          due_date: '2027-02-01',
        }),
      ),
      handleGetPayrolls(({ request }) => {
        payrollsUrl = new URL(request.url)
        return HttpResponse.json(payrollListResponse)
      }),
    )

    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    await user.click(
      await screen.findByRole('button', { name: 'View Internal Revenue Service tax payment' }),
    )

    expect(await screen.findByRole('heading', { name: 'Payment details' })).toBeInTheDocument()

    const startDate = Date.parse(payrollsUrl!.searchParams.get('start_date')!)
    const endDate = Date.parse(payrollsUrl!.searchParams.get('end_date')!)
    const dayMs = 86_400_000

    expect((endDate - startDate) / dayMs).toBeLessThanOrEqual(367)
    expect((endDate - Date.now()) / dayMs).toBeLessThanOrEqual(93)
  })

  it('resolves every liability pay period from one windowed payroll lookup', async () => {
    let payrollsUrl: URL | null = null
    const payrollsListResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      payrollsUrl = new URL(request.url)
      return HttpResponse.json(payrollListResponse)
    })
    const payrollShowResolver = vi.fn<HttpResponseResolver>(() => HttpResponse.json({}))
    server.use(handleGetPayrolls(payrollsListResolver), handleGetPayroll(payrollShowResolver))

    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    await user.click(
      await screen.findByRole('button', { name: 'View Internal Revenue Service tax payment' }),
    )

    expect(await screen.findByRole('heading', { name: 'Payment details' })).toBeInTheDocument()
    expect(payrollsListResolver).toHaveBeenCalledTimes(1)
    expect(payrollShowResolver).not.toHaveBeenCalled()

    // Window is the tax period (2026-09-01 – 2026-09-30) padded by 45 days on each end.
    expect(payrollsUrl!.searchParams.get('start_date')).toBe('2026-07-18')
    expect(payrollsUrl!.searchParams.get('end_date')).toBe('2026-11-14')
  })

  it('displays a jurisdiction 422 and recovers when the user retries', async () => {
    const message = 'must be two-letter state codes or US (invalid: BOGUS)'
    let failing = true
    const taxPaymentsResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      expect(request.headers.get('X-Gusto-API-Version')).toBe(API_VERSION)
      return failing
        ? HttpResponse.json(
            {
              errors: [{ error_key: 'jurisdiction', category: 'invalid_attribute_value', message }],
            },
            { status: 422 },
          )
        : HttpResponse.json([mockFederalTaxPayment])
    })
    server.use(handleGetTaxPayments(taxPaymentsResolver))
    renderWithProviders(<TaxPaymentsFlow companyId="company-123" onEvent={onEvent} />, enabledFlag)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.ERROR,
      expect.any(UnprocessableEntityError),
    )
    expect(taxPaymentsResolver).toHaveBeenCalledTimes(1)

    failing = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Tax payments' })).toBeVisible()
    expect(screen.queryByTestId('internal-error-card')).not.toBeInTheDocument()
    expect(taxPaymentsResolver).toHaveBeenCalledTimes(2)
  })

  it('decodes an unknown-jurisdiction response through the generated operation', async () => {
    const message = 'must be two-letter state codes or US (invalid: BOGUS)'
    const taxPaymentsResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      expect(new URL(request.url).searchParams.get('jurisdiction')).toBe('bogus')
      expect(request.headers.get('X-Gusto-API-Version')).toBe(API_VERSION)
      return HttpResponse.json(
        { errors: [{ error_key: 'jurisdiction', category: 'invalid_attribute_value', message }] },
        { status: 422, headers: { 'X-Gusto-API-Version': API_VERSION } },
      )
    })
    server.use(handleGetTaxPayments(taxPaymentsResolver))
    const { result } = renderHook(
      () => useTaxPaymentsGetTaxPayments({ companyUuid: 'company-123', jurisdiction: ['bogus'] }),
      { wrapper: GustoTestProvider },
    )

    await waitFor(() => {
      expect(result.current.error).toBeInstanceOf(UnprocessableEntityError)
    })
    const error = result.current.error
    if (!(error instanceof UnprocessableEntityError))
      throw new Error('Expected a decoded 422 API error')
    expect(error.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ errorKey: 'jurisdiction', message })]),
    )
    expect(error.httpMeta.response.headers.get('X-Gusto-API-Version')).toBe(API_VERSION)
    expect(taxPaymentsResolver).toHaveBeenCalledTimes(1)
  })
})
