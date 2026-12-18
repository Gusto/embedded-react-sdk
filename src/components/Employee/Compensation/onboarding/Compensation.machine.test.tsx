import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import type { Machine } from 'robot3'
import { Compensation } from './Compensation'
import { server } from '@/test/mocks/server'
import { handleGetEmployeeJobs } from '@/test/mocks/apis/employees'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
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

describe('Employee Compensation machine lifecycle', () => {
  beforeEach(() => {
    renderedMachines.length = 0
    setupApiTestMocks()
    server.use(handleGetEmployeeJobs(() => HttpResponse.json([])))
  })

  it('keeps the same machine when a parent re-renders with a fresh onEvent', async () => {
    const { rerender } = renderWithProviders(
      <Compensation employeeId="employee-1" startDate="2024-12-24" onEvent={vi.fn()} />,
    )
    await waitFor(() => {
      expect(renderedMachines.length).toBeGreaterThan(0)
    })
    const initialMachine = latestMachine()

    rerender(<Compensation employeeId="employee-1" startDate="2024-12-24" onEvent={vi.fn()} />)

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the employee changes', async () => {
    const { rerender } = renderWithProviders(
      <Compensation employeeId="employee-1" startDate="2024-12-24" onEvent={vi.fn()} />,
    )
    await waitFor(() => {
      expect(renderedMachines.length).toBeGreaterThan(0)
    })
    const initialMachine = latestMachine()

    rerender(<Compensation employeeId="employee-2" startDate="2024-12-24" onEvent={vi.fn()} />)

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
