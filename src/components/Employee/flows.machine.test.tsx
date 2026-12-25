import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import { DashboardFlow } from './Dashboard/DashboardFlow'
import { DocumentSigner } from './Documents/onboarding/DocumentSigner/DocumentSigner'
import { SelfOnboardingFlow } from './SelfOnboardingFlow/SelfOnboardingFlow'
import { TerminationFlow } from './Terminations/TerminationFlow/TerminationFlow'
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

async function firstRenderedMachine() {
  await waitFor(() => {
    expect(renderedMachines.length).toBeGreaterThan(0)
  })
  return latestMachine()
}

interface FlowCase {
  name: string
  renderFlow: (variant: 'initial' | 'changed') => ReactElement
}

function employeeIdFor(variant: 'initial' | 'changed') {
  return variant === 'initial' ? 'employee-1' : 'employee-2'
}

const flows: FlowCase[] = [
  {
    name: 'Dashboard DashboardFlow',
    renderFlow: variant => <DashboardFlow employeeId={employeeIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'DocumentSigner',
    renderFlow: variant => <DocumentSigner employeeId={employeeIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'SelfOnboardingFlow',
    renderFlow: variant => (
      <SelfOnboardingFlow
        companyId="company-1"
        employeeId={employeeIdFor(variant)}
        onEvent={vi.fn()}
      />
    ),
  },
  {
    name: 'TerminationFlow',
    renderFlow: variant => (
      <TerminationFlow
        companyId="company-1"
        employeeId={employeeIdFor(variant)}
        onEvent={vi.fn()}
      />
    ),
  },
]

describe.each(flows)('$name machine lifecycle', ({ renderFlow }) => {
  beforeEach(() => {
    renderedMachines.length = 0
    setupApiTestMocks()
  })

  it('keeps the same machine when a parent re-renders with a fresh onEvent', async () => {
    const { rerender } = renderWithProviders(renderFlow('initial'))
    const initialMachine = await firstRenderedMachine()

    rerender(renderFlow('initial'))

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the identifying props change', async () => {
    const { rerender } = renderWithProviders(renderFlow('initial'))
    const initialMachine = await firstRenderedMachine()

    rerender(renderFlow('changed'))

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
