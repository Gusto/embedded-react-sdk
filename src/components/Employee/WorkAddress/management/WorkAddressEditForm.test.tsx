import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, type HttpResponseResolver } from 'msw'
import { WorkAddressEditForm } from './WorkAddressEditForm'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { assertDefined } from '@/test-utils/assertions'

describe('WorkAddressEditForm', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    onEvent.mockClear()
    setupApiTestMocks()
  })

  it('renders management copy and current work address from fixtures', async () => {
    renderWithProviders(<WorkAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByText(/2216 Icie Villages/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Work address' })).toBeInTheDocument()
  })

  it('applies custom className', async () => {
    const { container } = renderWithProviders(
      <WorkAddressEditForm employeeId="employee-123" onEvent={onEvent} className="custom-class" />,
    )

    await waitFor(
      () => {
        expect(screen.getByText(/2216 Icie Villages/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(container.querySelector('.custom-class')).toBeInTheDocument()
  })

  it('opens the edit modal for a history row without re-fetching that row individually', async () => {
    const user = userEvent.setup()

    // Block the single-address retrieve endpoint. With the cache-warming fix,
    // editing a list-known row should not hit it; without the fix, the call
    // would hang and the page would stay in a loading state.
    const retrieveResolver = vi.fn<HttpResponseResolver>(() => new Promise(() => {}) as never)
    server.use(http.get(`${API_BASE_URL}/v1/work_addresses/:work_address_uuid`, retrieveResolver))

    renderWithProviders(<WorkAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    const [historyRowMenuButton] = await waitFor(
      () => {
        const buttons = screen.getAllByRole('button', { name: 'Open work address row actions' })
        expect(buttons.length).toBeGreaterThan(0)
        return buttons
      },
      { timeout: 5000 },
    )
    assertDefined(historyRowMenuButton)

    await user.click(historyRowMenuButton)
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Edit work address' })).toBeInTheDocument()
    expect(retrieveResolver).not.toHaveBeenCalled()
  })
})
