import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import { PayrollLanding } from './PayrollLanding'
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

describe('PayrollLanding machine lifecycle', () => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with a fresh ConfirmWireDetailsComponent', async () => {
    const { rerender } = renderWithProviders(
      <PayrollLanding
        companyId="company-123"
        onEvent={vi.fn()}
        ConfirmWireDetailsComponent={() => <></>}
      />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(
      <PayrollLanding
        companyId="company-123"
        onEvent={vi.fn()}
        ConfirmWireDetailsComponent={() => <></>}
      />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the company changes', async () => {
    const { rerender } = renderWithProviders(
      <PayrollLanding companyId="company-123" onEvent={vi.fn()} />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(<PayrollLanding companyId="company-456" onEvent={vi.fn()} />)

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
