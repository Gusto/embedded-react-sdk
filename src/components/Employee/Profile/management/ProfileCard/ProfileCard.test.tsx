import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProfileCard } from './ProfileCard'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'

describe('ProfileCard', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    onEvent.mockClear()
  })

  it('renders the basic-details title and Edit button once the employee loads', async () => {
    renderWithProviders(<ProfileCard employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Edit basic details/ })).toBeEnabled()
    })

    expect(screen.getByText('Basic details')).toBeInTheDocument()
  })

  it('fires EMPLOYEE_MANAGEMENT_PROFILE_EDIT_REQUESTED with { employeeId } when Edit is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProfileCard employeeId="employee-123" onEvent={onEvent} />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Edit basic details/ })).toBeEnabled()
    })

    await user.click(screen.getByRole('button', { name: /^Edit basic details/ }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.EMPLOYEE_MANAGEMENT_PROFILE_EDIT_REQUESTED,
      { employeeId: 'employee-123' },
    )
  })
})
