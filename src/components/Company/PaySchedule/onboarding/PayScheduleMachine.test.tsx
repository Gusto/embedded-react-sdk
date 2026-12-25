import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import { PaySchedule } from './PaySchedule'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { getPaySchedules } from '@/test/mocks/apis/payschedule'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const renderedMachines: Machine[] = []

vi.mock('@/components/Flow/Flow', async () => {
  const { useEffect } = await import('react')
  return {
    Flow: ({ machine }: { machine: Machine }) => {
      useEffect(() => {
        renderedMachines.push(machine)
      })
      return null
    },
  }
})

function latestMachine() {
  return renderedMachines[renderedMachines.length - 1]
}

describe('PaySchedule machine lifecycle', () => {
  beforeEach(() => {
    renderedMachines.length = 0
    setupApiTestMocks()
    server.use(getPaySchedules)
  })

  it('keeps the same machine when a parent re-renders with a fresh defaultValues object', async () => {
    const { rerender } = renderWithProviders(
      <PaySchedule
        companyId="company-123"
        onEvent={vi.fn()}
        defaultValues={{ customName: 'Weekly' }}
      />,
    )
    await waitFor(() => {
      expect(renderedMachines.length).toBeGreaterThan(0)
    })
    const initialMachine = latestMachine()

    rerender(
      <PaySchedule
        companyId="company-123"
        onEvent={vi.fn()}
        defaultValues={{ customName: 'Weekly' }}
      />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the company changes', async () => {
    const { rerender } = renderWithProviders(
      <PaySchedule companyId="company-123" onEvent={vi.fn()} />,
    )
    await waitFor(() => {
      expect(renderedMachines.length).toBeGreaterThan(0)
    })
    const initialMachine = latestMachine()

    rerender(<PaySchedule companyId="company-456" onEvent={vi.fn()} />)
    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
