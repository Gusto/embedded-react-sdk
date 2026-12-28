import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http, type HttpResponseResolver } from 'msw'
import { HomeAddressEditForm } from './HomeAddressEditForm'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { assertDefined } from '@/test-utils/assertions'

describe('HomeAddressEditForm', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    onEvent.mockClear()
    setupApiTestMocks()
  })

  it('renders management copy and current home address from fixtures', async () => {
    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByText(/100 5th Ave/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(screen.getByRole('heading', { name: 'Manage home address' })).toBeInTheDocument()
    expect(screen.getByText('Current home address')).toBeInTheDocument()
    expect(screen.getByText(/New York/)).toBeInTheDocument()
  })

  it('applies custom className', async () => {
    const { container } = renderWithProviders(
      <HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} className="custom-class" />,
    )

    await waitFor(
      () => {
        expect(screen.getByText(/100 5th Ave/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(container.querySelector('.custom-class')).toBeInTheDocument()
  })

  it('lists prior home addresses in history', async () => {
    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByText(/644 Fay Vista/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(screen.getByRole('heading', { name: 'Home address history' })).toBeInTheDocument()
    expect(screen.getByText(/Richmond/)).toBeInTheDocument()
  })

  it('opens the add-address modal when Change address is clicked', async () => {
    const user = userEvent.setup()

    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Change address' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(screen.getByRole('heading', { name: 'Add a new home address' })).toBeInTheDocument()
  })

  it('marks the Start date as required in the Add address modal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Change address' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Change address' }))

    const dialog = await screen.findByRole('dialog')
    const startDateLabel = within(dialog).getByText('Start date').closest('label')
    expect(startDateLabel).not.toBeNull()
    expect(startDateLabel?.textContent ?? '').not.toMatch(/\(optional\)/i)
  })

  it('keeps the Add address modal open and surfaces inline validation when Save is clicked with empty fields', async () => {
    const user = userEvent.setup()
    const createResolver = vi.fn<HttpResponseResolver>(() => HttpResponse.json({}, { status: 201 }))
    server.use(
      http.post(`${API_BASE_URL}/v1/employees/:employee_id/home_addresses`, createResolver),
    )

    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Change address' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Change address' }))

    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByRole('heading', { name: 'Add a new home address' }),
    ).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByText('Street address is required')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('heading', { name: 'Add a new home address' }),
    ).toBeInTheDocument()
    expect(createResolver).not.toHaveBeenCalled()
  })

  it('clears entered values when the Add address modal is closed and reopened', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Change address' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    await user.click(screen.getByRole('button', { name: 'Change address' }))

    const firstOpenDialog = await screen.findByRole('dialog')
    const street1FirstOpen = within(firstOpenDialog).getByLabelText(/Street 1/i)
    await user.type(street1FirstOpen, '999 Throwaway Lane')
    expect(street1FirstOpen).toHaveValue('999 Throwaway Lane')

    await user.click(within(firstOpenDialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Add a new home address' })).toBeNull()
    })

    await user.click(screen.getByRole('button', { name: 'Change address' }))

    const reopenedDialog = await screen.findByRole('dialog')
    expect(within(reopenedDialog).getByLabelText(/Street 1/i)).toHaveValue('')
  })

  it('keeps the Edit modal open and renders the submit error inside the modal when the API returns 422 (SDK-930)', async () => {
    const user = userEvent.setup()
    const updateResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(
        {
          errors: [
            {
              error_key: 'street_1',
              category: 'invalid_attribute_value',
              message: 'Could not be verified by USPS',
            },
          ],
        },
        { status: 422 },
      ),
    )
    server.use(http.put(`${API_BASE_URL}/v1/home_addresses/:uuid`, updateResolver))

    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    const editButton = await screen.findByRole('button', { name: /^Edit$/ }, { timeout: 5000 })
    await user.click(editButton)

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Edit home address' })).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(updateResolver).toHaveBeenCalledTimes(1)
    const summary = await within(dialog).findByRole('alert', {
      name: "We couldn't save this address",
    })
    expect(within(summary).getByText('Could not be verified by USPS')).toBeInTheDocument()
    const street1 = within(dialog).getByLabelText('Street 1')
    expect(street1).toBeInvalid()
    expect(street1).toHaveAccessibleDescription('Could not be verified by USPS')
    expect(within(dialog).getByRole('heading', { name: 'Edit home address' })).toBeInTheDocument()

    // BaseLayout renders page-level errors as role="alert"; the submit error must
    // stay scoped to the modal instead.
    const pageAlerts = screen.queryAllByRole('alert').filter(alert => !dialog.contains(alert))
    expect(pageAlerts).toHaveLength(0)
  })

  it('clears the submit error from the modal when it is closed and reopened (SDK-930)', async () => {
    const user = userEvent.setup()
    const updateResolver = vi.fn<HttpResponseResolver>(() =>
      HttpResponse.json(
        {
          errors: [
            {
              error_key: 'street_1',
              category: 'invalid_attribute_value',
              message: 'Could not be verified by USPS',
            },
          ],
        },
        { status: 422 },
      ),
    )
    server.use(http.put(`${API_BASE_URL}/v1/home_addresses/:uuid`, updateResolver))

    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    const editButton = await screen.findByRole('button', { name: /^Edit$/ }, { timeout: 5000 })
    await user.click(editButton)
    const firstOpenDialog = await screen.findByRole('dialog')
    await user.click(within(firstOpenDialog).getByRole('button', { name: 'Save' }))
    await within(firstOpenDialog).findByText("We couldn't save this address")

    await user.click(within(firstOpenDialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    await user.click(await screen.findByRole('button', { name: /^Edit$/ }))

    const reopenedDialog = await screen.findByRole('dialog')
    expect(
      within(reopenedDialog).getByRole('heading', { name: 'Edit home address' }),
    ).toBeInTheDocument()
    expect(within(reopenedDialog).queryByText("We couldn't save this address")).toBeNull()
  })

  it('keeps the Current home address card pinned to the active row when editing a history row', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    // Fixture: 100 5th Ave is active, 644 Fay Vista is in history.
    await waitFor(
      () => {
        expect(screen.getByText(/100 5th Ave/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    const currentSection = screen
      .getByRole('heading', { name: 'Current home address' })
      .closest<HTMLElement>('[data-testid="data-box"]')
    assertDefined(currentSection)
    expect(within(currentSection).getByText(/100 5th Ave/)).toBeInTheDocument()

    const [historyRowMenuButton] = screen.getAllByRole('button', {
      name: 'Open address row actions',
    })
    assertDefined(historyRowMenuButton)
    await user.click(historyRowMenuButton)
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()

    // The Current card must keep showing the active address rather than mirroring
    // whichever row the edit modal is pointing at.
    expect(within(currentSection).getByText(/100 5th Ave/)).toBeInTheDocument()
    expect(within(currentSection).queryByText(/644 Fay Vista/)).toBeNull()
  })

  it('opens the edit modal for a history row without re-fetching that row individually', async () => {
    const user = userEvent.setup()

    // Block the single-address retrieve endpoint. With the cache-warming fix,
    // editing a list-known row should not hit it; without the fix, the call
    // would hang and the page would stay in a loading state.
    const retrieveResolver = vi.fn<HttpResponseResolver>(() => new Promise(() => {}) as never)
    server.use(http.get(`${API_BASE_URL}/v1/home_addresses/:uuid`, retrieveResolver))

    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByText(/644 Fay Vista/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    const menuButtons = screen.getAllByRole('button', {
      name: 'Open address row actions',
    })
    await user.click(menuButtons[0] as HTMLElement)
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Edit home address' })).toBeInTheDocument()
    expect(retrieveResolver).not.toHaveBeenCalled()
  })

  it('exposes the Start date field in the Edit modal so it can be corrected', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HomeAddressEditForm employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(
      () => {
        expect(screen.getByText(/644 Fay Vista/)).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    const menuButtons = screen.getAllByRole('button', {
      name: 'Open address row actions',
    })
    await user.click(menuButtons[0] as HTMLElement)
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Edit home address' })).toBeInTheDocument()
    // Start date field must be present so the effective date can be corrected
    // without round-tripping through delete + create.
    expect(within(dialog).getByText('Start date')).toBeInTheDocument()
  })

  it('renders a partner-supplied LoaderComponent while loading', async () => {
    const CustomLoader = () => <div data-testid="custom-loader">Loading…</div>

    renderWithProviders(
      <HomeAddressEditForm
        employeeId="employee-123"
        onEvent={onEvent}
        LoaderComponent={CustomLoader}
      />,
    )

    // The custom indicator renders while the management hook is loading, proving
    // LoaderComponent threads from the public component down to BaseLayout.
    expect(screen.getByTestId('custom-loader')).toBeInTheDocument()

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Manage home address' })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )

    expect(screen.queryByTestId('custom-loader')).toBeNull()
  })
})
