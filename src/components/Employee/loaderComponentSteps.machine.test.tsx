import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import { Deductions } from './Deductions/onboarding/Deductions'
import { PaymentMethod } from './PaymentMethod/onboarding/PaymentMethod'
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

async function firstRenderedMachine() {
  await waitFor(() => {
    expect(renderedMachines.length).toBeGreaterThan(0)
  })
  return latestMachine()
}

const steps = [
  { name: 'Deductions', Step: Deductions },
  { name: 'PaymentMethod', Step: PaymentMethod },
]

describe.each(steps)('Employee $name step machine lifecycle', ({ Step }) => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with a fresh LoaderComponent', async () => {
    const { rerender } = renderWithProviders(
      <Step employeeId="employee-1" onEvent={vi.fn()} LoaderComponent={() => <></>} />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(<Step employeeId="employee-1" onEvent={vi.fn()} LoaderComponent={() => <></>} />)

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the employee changes', async () => {
    const { rerender } = renderWithProviders(<Step employeeId="employee-1" onEvent={vi.fn()} />)
    const initialMachine = await firstRenderedMachine()

    rerender(<Step employeeId="employee-2" onEvent={vi.fn()} />)

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
