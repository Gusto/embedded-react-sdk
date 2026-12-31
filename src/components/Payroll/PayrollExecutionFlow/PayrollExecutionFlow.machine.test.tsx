import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { Machine } from 'robot3'
import { PayrollExecutionInternalFlow } from './PayrollExecutionFlow'
import type { FlowBreadcrumb } from '@/components/Common/FlowBreadcrumbs/FlowBreadcrumbsTypes'

const renderedMachines: Machine[] = []

vi.mock('@/components/Flow/Flow', () => ({
  Flow: ({ machine }: { machine: Machine }) => {
    renderedMachines.push(machine)
    return null
  },
}))

const COMPANY_ID = 'company-123'
const PAYROLL_ID = 'payroll-456'

function createPrefixBreadcrumbs(): FlowBreadcrumb[] {
  return [{ id: 'landing', label: 'Payroll', namespace: 'Payroll.PayrollLanding' }]
}

function latestMachine() {
  return renderedMachines[renderedMachines.length - 1]
}

describe('PayrollExecutionInternalFlow', () => {
  beforeEach(() => {
    renderedMachines.length = 0
  })

  it('keeps the same machine when a parent re-renders with fresh prop references', () => {
    const { rerender } = render(
      <PayrollExecutionInternalFlow
        companyId={COMPANY_ID}
        payrollId={PAYROLL_ID}
        onEvent={vi.fn()}
        prefixBreadcrumbs={createPrefixBreadcrumbs()}
        ConfirmWireDetailsComponent={() => null}
      />,
    )
    const initialMachine = latestMachine()

    rerender(
      <PayrollExecutionInternalFlow
        companyId={COMPANY_ID}
        payrollId={PAYROLL_ID}
        onEvent={vi.fn()}
        prefixBreadcrumbs={createPrefixBreadcrumbs()}
        ConfirmWireDetailsComponent={() => null}
      />,
    )

    expect(latestMachine()).toBe(initialMachine)
  })

  it('builds a new machine when the payroll changes', () => {
    const { rerender } = render(
      <PayrollExecutionInternalFlow
        companyId={COMPANY_ID}
        payrollId={PAYROLL_ID}
        onEvent={vi.fn()}
      />,
    )
    const initialMachine = latestMachine()

    rerender(
      <PayrollExecutionInternalFlow
        companyId={COMPANY_ID}
        payrollId="payroll-789"
        onEvent={vi.fn()}
      />,
    )

    expect(latestMachine()).not.toBe(initialMachine)
  })
})
