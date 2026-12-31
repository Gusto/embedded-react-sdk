import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Machine } from 'robot3'
import { EmployeeListFlow } from './EmployeeListFlow'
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

describe('EmployeeListFlow machine lifecycle', () => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a seed-only prop changes', () => {
    const { rerender } = renderWithProviders(
      <EmployeeListFlow companyId="company-123" onEvent={vi.fn()} withEmployeeI9={false} />,
    )
    const initialMachine = latestMachine()

    rerender(<EmployeeListFlow companyId="company-123" onEvent={vi.fn()} withEmployeeI9 />)

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the company changes', () => {
    const { rerender } = renderWithProviders(
      <EmployeeListFlow companyId="company-123" onEvent={vi.fn()} />,
    )
    const initialMachine = latestMachine()

    rerender(<EmployeeListFlow companyId="company-456" onEvent={vi.fn()} />)

    expect(latestMachine()).not.toBe(initialMachine)
  })
})
