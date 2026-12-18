import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import type { Machine } from 'robot3'
import type * as ReactRobot from 'react-robot'
import { Locations } from './Company/Locations/onboarding/Locations'
import { StateTaxes } from './Company/StateTaxes/onboarding/StateTaxes'
import { InformationRequestsFlow } from './InformationRequests/InformationRequests'
import { ConfirmWireDetails } from './Payroll/ConfirmWireDetails/ConfirmWireDetails'
import { DismissalFlow } from './Payroll/Dismissal/DismissalFlow'
import { OffCycleFlow } from './Payroll/OffCycle/OffCycleFlow'
import { PrintChecks } from './Payroll/PrintChecks/PrintChecks'
import { RecoveryCases } from './Payroll/RecoveryCases/RecoveryCases'
import { TimeOffFlow } from './TimeOff/TimeOffFlow/TimeOffFlow'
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

vi.mock('react-robot', async importOriginal => {
  const actual = await importOriginal<typeof ReactRobot>()
  const { useEffect } = await import('react')
  return {
    ...actual,
    useMachine: (machine: Machine) => {
      useEffect(() => {
        renderedMachines.push(machine)
      })
      return actual.useMachine(machine)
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

type Variant = 'initial' | 'changed'

function companyIdFor(variant: Variant) {
  return variant === 'initial' ? 'company-1' : 'company-2'
}

interface FlowCase {
  name: string
  renderFlow: (variant: Variant) => ReactElement
}

const flows: FlowCase[] = [
  {
    name: 'Company Locations',
    renderFlow: variant => <Locations companyId={companyIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'Company StateTaxes',
    renderFlow: variant => <StateTaxes companyId={companyIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'InformationRequestsFlow',
    renderFlow: variant => (
      <InformationRequestsFlow companyId={companyIdFor(variant)} onEvent={vi.fn()} />
    ),
  },
  {
    name: 'ConfirmWireDetails',
    renderFlow: variant => (
      <ConfirmWireDetails companyId={companyIdFor(variant)} onEvent={vi.fn()} />
    ),
  },
  {
    name: 'DismissalFlow',
    renderFlow: variant => <DismissalFlow companyId={companyIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'OffCycleFlow',
    renderFlow: variant => <OffCycleFlow companyId={companyIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'PrintChecks',
    renderFlow: variant => (
      <PrintChecks companyId={companyIdFor(variant)} payrollId="payroll-1" onEvent={vi.fn()} />
    ),
  },
  {
    name: 'RecoveryCases',
    renderFlow: variant => <RecoveryCases companyId={companyIdFor(variant)} onEvent={vi.fn()} />,
  },
  {
    name: 'TimeOffFlow',
    renderFlow: variant => <TimeOffFlow companyId={companyIdFor(variant)} onEvent={vi.fn()} />,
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

  it('builds a new machine when the company changes', async () => {
    const { rerender } = renderWithProviders(renderFlow('initial'))
    const initialMachine = await firstRenderedMachine()

    rerender(renderFlow('changed'))

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})

describe('InformationRequestsFlow machine lifecycle with a partner LoaderComponent', () => {
  beforeEach(() => {
    renderedMachines.length = 0
    setupApiTestMocks()
  })

  it('keeps the same machine when a parent re-renders with a fresh LoaderComponent', async () => {
    const { rerender } = renderWithProviders(
      <InformationRequestsFlow
        companyId="company-1"
        onEvent={vi.fn()}
        LoaderComponent={() => <></>}
      />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(
      <InformationRequestsFlow
        companyId="company-1"
        onEvent={vi.fn()}
        LoaderComponent={() => <></>}
      />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })
})

describe('OffCycleFlow and StateTaxes machine lifecycle when a toggle changes', () => {
  beforeEach(() => {
    renderedMachines.length = 0
    setupApiTestMocks()
  })

  it('builds a new StateTaxes machine when showContinueButton changes', async () => {
    const { rerender } = renderWithProviders(
      <StateTaxes companyId="company-1" onEvent={vi.fn()} showContinueButton />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(<StateTaxes companyId="company-1" onEvent={vi.fn()} showContinueButton={false} />)

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })

  it('builds a new OffCycleFlow machine when withReimbursements changes', async () => {
    const { rerender } = renderWithProviders(
      <OffCycleFlow companyId="company-1" onEvent={vi.fn()} withReimbursements />,
    )
    const initialMachine = await firstRenderedMachine()

    rerender(<OffCycleFlow companyId="company-1" onEvent={vi.fn()} withReimbursements={false} />)

    await waitFor(() => {
      expect(latestMachine()).not.toBe(initialMachine)
    })
  })
})
