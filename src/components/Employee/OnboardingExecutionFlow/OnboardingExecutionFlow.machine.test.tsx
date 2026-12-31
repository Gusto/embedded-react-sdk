import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Machine } from 'robot3'
import { OnboardingExecutionFlow } from './OnboardingExecutionFlow'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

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

describe('OnboardingExecutionFlow machine lifecycle', () => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with a fresh defaultValues object', () => {
    const { rerender } = renderWithProviders(
      <OnboardingExecutionFlow
        companyId="company-123"
        onEvent={vi.fn()}
        defaultValues={{ compensation: { title: 'Engineer' } }}
      />,
    )
    const initialMachine = latestMachine()

    rerender(
      <OnboardingExecutionFlow
        companyId="company-123"
        onEvent={vi.fn()}
        defaultValues={{ compensation: { title: 'Engineer' } }}
      />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the starting employee changes', () => {
    const { rerender } = renderWithProviders(
      <OnboardingExecutionFlow
        companyId="company-123"
        initialEmployeeId="employee-1"
        onEvent={vi.fn()}
      />,
    )
    const initialMachine = latestMachine()

    rerender(
      <OnboardingExecutionFlow
        companyId="company-123"
        initialEmployeeId="employee-2"
        onEvent={vi.fn()}
      />,
    )

    expect(latestMachine()).not.toBe(initialMachine)
  })
})
