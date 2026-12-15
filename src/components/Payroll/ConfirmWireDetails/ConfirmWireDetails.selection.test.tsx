import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { ConfirmWireDetails } from './ConfirmWireDetails'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { handleGetWireInRequests, createWireInRequest } from '@/test/mocks/apis/wire_in_requests'
import { handleGetPayrolls } from '@/test/mocks/apis/payrolls'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { API_BASE_URL } from '@/test/constants'
import { createSdkQueryClient } from '@/contexts/ApiProvider/createSdkQueryClient'

const olderRequest = createWireInRequest({
  uuid: 'wire-older',
  unique_tracking_code: 'TRACK-OLDER',
  payment_uuid: 'payroll-older',
  requested_amount: '1000.00',
})
const newerRequest = createWireInRequest({
  uuid: 'wire-newer',
  unique_tracking_code: 'TRACK-NEWER',
  payment_uuid: 'payroll-newer',
  requested_amount: '2000.00',
})

const oldestFirst = [olderRequest, newerRequest]
const newestFirst = [newerRequest, olderRequest]

function handleGetWireInRequest(resolver: HttpResponseResolver) {
  return http.get(`${API_BASE_URL}/v1/wire_in_requests/:wire_in_request_uuid`, resolver)
}

describe('ConfirmWireDetails request selection', () => {
  beforeEach(() => {
    setupApiTestMocks()
    server.use(handleGetPayrolls(() => HttpResponse.json([])))
  })

  describe.each([
    ['oldest-first', oldestFirst],
    ['newest-first', newestFirst],
  ])('when the list is returned %s', (_label, list) => {
    it('opens the request named by wireInId, regardless of response order', async () => {
      const user = userEvent.setup()
      let requestedWireInId: string | readonly string[] | undefined
      const getRequestResolver = vi.fn<HttpResponseResolver>(({ params }) => {
        requestedWireInId = params.wire_in_request_uuid
        return HttpResponse.json(olderRequest)
      })
      server.use(
        handleGetWireInRequests(() => HttpResponse.json(list)),
        handleGetWireInRequest(getRequestResolver),
      )

      render(
        <GustoTestProvider>
          <ConfirmWireDetails companyId="company-123" wireInId="wire-older" onEvent={vi.fn()} />
        </GustoTestProvider>,
      )

      await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))

      expect(await screen.findByText('TRACK-OLDER')).toBeInTheDocument()
      expect(screen.queryByText('TRACK-NEWER')).toBeNull()

      await user.click(screen.getByRole('button', { name: "I've made a wire transfer" }))

      await waitFor(() => {
        expect(getRequestResolver).toHaveBeenCalled()
      })
      expect(requestedWireInId).toBe('wire-older')
    })
  })

  it('without wireInId, preselects the first awaiting-funds request in response order', async () => {
    const user = userEvent.setup()
    server.use(handleGetWireInRequests(() => HttpResponse.json(newestFirst)))

    render(
      <GustoTestProvider>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))

    expect(await screen.findByText('TRACK-NEWER')).toBeInTheDocument()
  })

  it('without wireInId, preselects the other request when the same data arrives oldest-first', async () => {
    const user = userEvent.setup()
    server.use(handleGetWireInRequests(() => HttpResponse.json(oldestFirst)))

    render(
      <GustoTestProvider>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))

    expect(await screen.findByText('TRACK-OLDER')).toBeInTheDocument()
  })

  it('without wireInId, shows instructions for a request that is still waiting after the list refreshes', async () => {
    const user = userEvent.setup()
    const queryClient = createSdkQueryClient()
    let currentList = newestFirst
    server.use(handleGetWireInRequests(() => HttpResponse.json(currentList)))

    render(
      <GustoTestProvider queryClient={queryClient}>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await screen.findByRole('button', { name: 'Start your wire transfer' })

    currentList = [olderRequest]
    await queryClient.invalidateQueries()

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))

    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('TRACK-OLDER')).toBeInTheDocument()
  })

  it('without wireInId, confirms the request picked in the dropdown', async () => {
    const user = userEvent.setup()
    let requestedWireInId: string | readonly string[] | undefined
    server.use(
      handleGetWireInRequests(() => HttpResponse.json(newestFirst)),
      handleGetWireInRequest(({ params }) => {
        requestedWireInId = params.wire_in_request_uuid
        return HttpResponse.json(olderRequest)
      }),
    )

    render(
      <GustoTestProvider>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: /Wire transfer for payroll/ }),
    )
    await user.click(await screen.findByRole('option', { name: 'Payroll for $1,000.00' }))

    expect(await within(dialog).findByText('TRACK-OLDER')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: "I've made a wire transfer" }))

    await waitFor(() => {
      expect(requestedWireInId).toBe('wire-older')
    })
  })

  it('without wireInId, keeps the confirmation form on the same request when a refresh drops it from the list', async () => {
    const user = userEvent.setup()
    const queryClient = createSdkQueryClient()
    let currentList = newestFirst
    const requestedWireInIds: string[] = []
    server.use(
      handleGetWireInRequests(() => HttpResponse.json(currentList)),
      handleGetWireInRequest(({ params }) => {
        requestedWireInIds.push(String(params.wire_in_request_uuid))
        return HttpResponse.json(newerRequest)
      }),
    )

    render(
      <GustoTestProvider queryClient={queryClient}>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: "I've made a wire transfer" }),
    )
    await waitFor(() => {
      expect(requestedWireInIds).toEqual(['wire-newer'])
    })

    currentList = [olderRequest]
    await queryClient.invalidateQueries()

    await waitFor(() => {
      expect(requestedWireInIds.length).toBeGreaterThan(1)
    })
    expect(new Set(requestedWireInIds)).toEqual(new Set(['wire-newer']))
  })

  it('starts every new session from the live list, even after the previous one was dismissed on the confirmation form', async () => {
    const user = userEvent.setup()
    const queryClient = createSdkQueryClient()
    let currentList = newestFirst
    server.use(
      handleGetWireInRequests(() => HttpResponse.json(currentList)),
      handleGetWireInRequest(() => HttpResponse.json(newerRequest)),
    )

    render(
      <GustoTestProvider queryClient={queryClient}>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: "I've made a wire transfer" }),
    )
    const submitButton = await within(dialog).findByRole('button', { name: 'Submit' })

    submitButton.focus()
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    currentList = [olderRequest]
    await queryClient.invalidateQueries()

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))

    const reopenedDialog = await screen.findByRole('dialog')
    expect(await within(reopenedDialog).findByText('TRACK-OLDER')).toBeInTheDocument()
  })

  it('shows the confirmation alert on the banner after the form is submitted, and clears it when a new transfer starts', async () => {
    const user = userEvent.setup()
    server.use(
      handleGetWireInRequests(() => HttpResponse.json([olderRequest])),
      handleGetWireInRequest(() => HttpResponse.json(olderRequest)),
      http.put(`${API_BASE_URL}/v1/wire_in_requests/:wire_in_request_uuid`, () =>
        HttpResponse.json(olderRequest),
      ),
    )

    render(
      <GustoTestProvider>
        <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: "I've made a wire transfer" }),
    )

    await user.type(await within(dialog).findByLabelText('Total amount sent'), '1000')
    const dateInput = within(dialog).getByLabelText('Date sent')
    await user.type(within(dateInput).getByRole('spinbutton', { name: /^month/i }), '12')
    await user.type(within(dateInput).getByRole('spinbutton', { name: /^day/i }), '14')
    await user.type(within(dateInput).getByRole('spinbutton', { name: /^year/i }), '2026')
    await user.type(within(dialog).getByLabelText(/Initiating bank/), 'Test Bank')
    await user.click(within(dialog).getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText('Wire details submitted')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start your wire transfer' }))

    const nextDialog = await screen.findByRole('dialog')
    expect(await within(nextDialog).findByText('TRACK-OLDER')).toBeInTheDocument()
    expect(screen.queryByText('Wire details submitted')).toBeNull()
  })

  it('forwards every flow event to the partner callback, in order', async () => {
    const user = userEvent.setup()
    const onEvent = vi.fn()
    server.use(
      handleGetWireInRequests(() => HttpResponse.json(newestFirst)),
      handleGetWireInRequest(() => HttpResponse.json(olderRequest)),
    )

    render(
      <GustoTestProvider>
        <ConfirmWireDetails companyId="company-123" onEvent={onEvent} />
      </GustoTestProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Start your wire transfer' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(
      await within(dialog).findByRole('button', { name: /Wire transfer for payroll/ }),
    )
    await user.click(await screen.findByRole('option', { name: 'Payroll for $1,000.00' }))
    await user.click(within(dialog).getByRole('button', { name: "I've made a wire transfer" }))
    await user.click(await within(dialog).findByRole('button', { name: 'Cancel' }))

    expect(onEvent.mock.calls.map(([type]) => type)).toEqual([
      'payroll/wire/startTransfer',
      'payroll/wire/instructions/select',
      'payroll/wire/instructions/done',
      'payroll/wire/form/cancel',
    ])
  })

  describe('when a payroll request has no matching payroll in the processed list', () => {
    it('labels each request by its wire amount in the banner list and the request dropdown', async () => {
      const user = userEvent.setup()
      server.use(handleGetWireInRequests(() => HttpResponse.json(newestFirst)))

      render(
        <GustoTestProvider>
          <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
        </GustoTestProvider>,
      )

      expect(await screen.findByText('Payroll for $2,000.00')).toBeInTheDocument()
      expect(screen.getByText('Payroll for $1,000.00')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Start your wire transfer' }))
      const dialog = await screen.findByRole('dialog')
      await user.click(
        await within(dialog).findByRole('button', { name: /Wire transfer for payroll/ }),
      )

      const options = await screen.findAllByRole('option')
      expect(options.map(option => option.textContent)).toEqual([
        'Payroll for $2,000.00',
        'Payroll for $1,000.00',
      ])
    })

    it('titles a single request banner by its wire amount', async () => {
      server.use(handleGetWireInRequests(() => HttpResponse.json([olderRequest])))

      render(
        <GustoTestProvider>
          <ConfirmWireDetails companyId="company-123" onEvent={vi.fn()} />
        </GustoTestProvider>,
      )

      expect(
        await screen.findByText('Wire transfer details required for payroll of $1,000.00'),
      ).toBeInTheDocument()
    })
  })
})
