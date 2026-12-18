import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { Machine } from 'robot3'
import { OnboardingFlow } from './OnboardingFlow'

const renderedMachines: Machine[] = []

vi.mock('@/components/Flow/Flow', () => ({
  Flow: ({ machine }: { machine: Machine }) => {
    renderedMachines.push(machine)
    return null
  },
}))

function latestMachine() {
  return renderedMachines[renderedMachines.length - 1]
}

describe('OnboardingFlow machine lifecycle', () => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with a fresh defaultValues object', () => {
    const { rerender } = render(
      <OnboardingFlow
        companyId="company-123"
        onEvent={vi.fn()}
        defaultValues={{ paySchedule: { customName: 'Weekly' } }}
      />,
    )
    const initialMachine = latestMachine()

    rerender(
      <OnboardingFlow
        companyId="company-123"
        onEvent={vi.fn()}
        defaultValues={{ paySchedule: { customName: 'Weekly' } }}
      />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the company changes', () => {
    const { rerender } = render(<OnboardingFlow companyId="company-123" onEvent={vi.fn()} />)
    const initialMachine = latestMachine()

    rerender(<OnboardingFlow companyId="company-456" onEvent={vi.fn()} />)

    expect(latestMachine()).not.toBe(initialMachine)
  })
})
