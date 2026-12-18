import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import { ContractorListFlow } from './ContractorListFlow/ContractorListFlow'
import { DashboardFlow } from './Dashboard/DashboardFlow'
import { DocumentSigner } from './Documents/onboarding/DocumentSigner/DocumentSigner'
import { PaymentFlow } from './Payments/PaymentFlow/PaymentFlow'
import { SelfOnboardingFlow } from './SelfOnboardingFlow/SelfOnboardingFlow'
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

const flows: FlowCase[] = [
  {
    name: 'ContractorListFlow',
    renderFlow: variant => (
      <ContractorListFlow
        companyId={variant === 'initial' ? 'company-1' : 'company-2'}
        onEvent={vi.fn()}
      />
    ),
  },
  {
    name: 'Dashboard DashboardFlow',
    renderFlow: variant => (
      <DashboardFlow
        contractorId={variant === 'initial' ? 'contractor-1' : 'contractor-2'}
        onEvent={vi.fn()}
      />
    ),
  },
  {
    name: 'DocumentSigner',
    renderFlow: variant => (
      <DocumentSigner
        contractorId={variant === 'initial' ? 'contractor-1' : 'contractor-2'}
        onEvent={vi.fn()}
      />
    ),
  },
  {
    name: 'PaymentFlow',
    renderFlow: variant => (
      <PaymentFlow
        companyId={variant === 'initial' ? 'company-1' : 'company-2'}
        onEvent={vi.fn()}
      />
    ),
  },
  {
    name: 'SelfOnboardingFlow',
    renderFlow: variant => (
      <SelfOnboardingFlow
        companyId="company-1"
        contractorId={variant === 'initial' ? 'contractor-1' : 'contractor-2'}
        onEvent={vi.fn()}
      />
    ),
  },
]

describe.each(flows)('$name machine lifecycle', ({ renderFlow }) => {
  beforeEach(() => {
    renderedMachines.length = 0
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
