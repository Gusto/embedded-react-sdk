import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Machine } from 'robot3'
import { DashboardFlow } from './DashboardFlow'
import { renderWithProviders } from '@/test-utils/renderWithProviders'

const renderedMachines: Machine[] = []

vi.mock('@/components/Flow/Flow', () => ({
  Flow: ({ machine }: { machine: Machine }) => {
    renderedMachines.push(machine)
    return null
  },
}))

const unstableFeatures = { companySettingsDashboard: true }

function latestMachine() {
  return renderedMachines[renderedMachines.length - 1]
}

describe('DashboardFlow', () => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with a fresh onEvent and viewer', () => {
    const { rerender } = renderWithProviders(
      <DashboardFlow companyId="company-123" onEvent={vi.fn()} viewerSignatoryId="signatory-1" />,
      { unstableFeatures },
    )
    const initialMachine = latestMachine()

    rerender(
      <DashboardFlow companyId="company-123" onEvent={vi.fn()} viewerSignatoryId="signatory-2" />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when a capability toggle changes', () => {
    const { rerender } = renderWithProviders(
      <DashboardFlow companyId="company-123" onEvent={vi.fn()} enableAutoPilot={false} />,
      { unstableFeatures },
    )
    const initialMachine = latestMachine()

    rerender(<DashboardFlow companyId="company-123" onEvent={vi.fn()} enableAutoPilot />)

    expect(latestMachine()).not.toBe(initialMachine)
  })
})
