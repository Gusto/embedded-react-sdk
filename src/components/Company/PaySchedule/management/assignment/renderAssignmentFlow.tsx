import { vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PayScheduleFlow } from '../PayScheduleFlow'
import { PayScheduleAssignmentTypeSelect } from '../PayScheduleAssignmentTypeSelect'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import type { OnEventType } from '@/components/Base/useBase'
import type { EventType } from '@/shared/constants'

/**
 * Mounts `PayScheduleFlow` and opens employee assignment from the overview's Manage action.
 *
 * @internal
 */
export async function renderAssignmentFlow(onEvent: OnEventType<EventType, unknown> = vi.fn()) {
  const result = renderWithProviders(
    <PayScheduleFlow companyId="123" onEvent={onEvent} enableMultipleSchedules />,
    { unstableFeatures: { managePaySchedules: true } },
  )
  await userEvent.setup().click(await screen.findByRole('button', { name: /manage/i }))
  return result
}

/**
 * Mounts the assignment type step on its own, for states the overview would otherwise hide
 * behind its own loading and error handling.
 *
 * @internal
 */
export function renderTypeStep() {
  return renderWithProviders(
    <PayScheduleAssignmentTypeSelect companyId="123" onEvent={vi.fn()} />,
    { unstableFeatures: { managePaySchedules: true } },
  )
}
