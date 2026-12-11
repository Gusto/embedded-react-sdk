import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PayScheduleCreateForm } from './PayScheduleCreateForm'
import { server } from '@/test/mocks/server'
import { componentEvents } from '@/shared/constants'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { getPaySchedulePreview } from '@/test/mocks/apis/payschedule'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

describe('PayScheduleCreateForm', () => {
  beforeEach(() => {
    setupApiTestMocks()
    server.use(getPaySchedulePreview)
  })

  it('shows Cancel by default and emits CANCEL when it is used', async () => {
    const user = userEvent.setup()
    const onEvent = vi.fn()
    renderWithProviders(<PayScheduleCreateForm companyId="123" onEvent={onEvent} />, {
      unstableFeatures: { managePaySchedules: true },
    })

    await user.click(await screen.findByRole('button', { name: /cancel/i }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL)
  })

  it('omits Cancel when showCancelButton is false', async () => {
    renderWithProviders(
      <PayScheduleCreateForm companyId="123" showCancelButton={false} onEvent={vi.fn()} />,
      { unstableFeatures: { managePaySchedules: true } },
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
    })
    expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull()
  })
})
