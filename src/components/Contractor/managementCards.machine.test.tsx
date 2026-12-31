import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import { Address } from './Address/management/Address'
import { Compensation } from './Compensation/management/Compensation'
import { PaymentMethod } from './PaymentMethod/management/PaymentMethod'
import { Profile } from './Profile/management/Profile'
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

const cards = [
  { name: 'Address', Card: Address },
  { name: 'Compensation', Card: Compensation },
  { name: 'PaymentMethod', Card: PaymentMethod },
  { name: 'Profile', Card: Profile },
]

describe.each(cards)('Contractor $name management card machine lifecycle', ({ Card }) => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with a fresh LoaderComponent', async () => {
    const { rerender } = renderWithProviders(
      <Card contractorId="contractor-1" onEvent={vi.fn()} LoaderComponent={() => <></>} />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(<Card contractorId="contractor-1" onEvent={vi.fn()} LoaderComponent={() => <></>} />)

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the contractor changes', async () => {
    const { rerender } = renderWithProviders(<Card contractorId="contractor-1" onEvent={vi.fn()} />)
    const initialMachine = await firstRenderedMachine()

    rerender(<Card contractorId="contractor-2" onEvent={vi.fn()} />)

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
