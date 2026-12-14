import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DashboardViewContextual, type DashboardContextInterface } from './DashboardComponents'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { FlowContext } from '@/components/Flow/useFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'

type SuccessAlert = NonNullable<DashboardContextInterface['successAlert']>

function renderDashboardWithAlert(
  successAlert: SuccessAlert,
  onEvent: DashboardContextInterface['onEvent'] = vi.fn(),
) {
  const ctx: DashboardContextInterface = {
    component: DashboardViewContextual,
    onEvent,
    employeeId: 'employee-123',
    successAlert,
  }
  return renderWithProviders(
    <FlowContext.Provider value={ctx}>
      <DashboardViewContextual />
    </FlowContext.Provider>,
  )
}

describe('DashboardViewContextual success alerts', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  it('renders the label for every success alert code', async () => {
    const expectedLabels: Array<[SuccessAlert, string]> = [
      ['bankAccountAdded', 'Bank account successfully added.'],
      ['bankAccountDeleted', 'Bank account successfully deleted.'],
      ['splitUpdated', 'Split payment successfully updated.'],
      ['deductionAdded', 'Deduction successfully added.'],
      ['deductionUpdated', 'Deduction successfully updated.'],
      ['deductionDeleted', 'Deduction successfully deleted.'],
      ['jobAdded', 'Job successfully added.'],
      ['profileUpdated', 'Profile updated'],
      ['federalTaxesUpdated', 'Federal tax settings successfully updated.'],
      ['stateTaxesUpdated', 'Successfully updated state tax settings.'],
    ]

    for (const [alert, label] of expectedLabels) {
      const { unmount } = renderDashboardWithAlert(alert)
      expect(await screen.findByText(label)).toBeInTheDocument()
      unmount()
    }
  })

  it('emits EMPLOYEE_DISMISS when the alert is dismissed', async () => {
    const user = userEvent.setup()
    const onEvent = vi.fn()
    renderDashboardWithAlert('federalTaxesUpdated', onEvent)

    await screen.findByText('Federal tax settings successfully updated.')
    await user.click(screen.getByRole('button', { name: /dismiss|close/i }))

    expect(onEvent).toHaveBeenCalledWith(componentEvents.EMPLOYEE_DISMISS, null)
  })
})
