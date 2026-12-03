import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { CompensationFlow } from './CompensationFlow'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { server } from '@/test/mocks/server'
import { handleGetEmployeeJobs } from '@/test/mocks/apis/employees'
import { getMinimumWages } from '@/test/mocks/apis/company_locations'
import { buildEmployeeWithJobs } from '@/test/factories/jobsAndCompensations'
import { componentEvents } from '@/shared/constants'

describe('CompensationFlow', () => {
  const onEvent = vi.fn()

  beforeEach(() => {
    setupApiTestMocks()
    server.use(getMinimumWages)
    onEvent.mockClear()
  })

  it('opens the edit form for the given job and forwards its cancel event', async () => {
    server.use(
      handleGetEmployeeJobs(() =>
        HttpResponse.json(buildEmployeeWithJobs({ scenario: 'singleNonexempt' })),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <CompensationFlow
        employeeId="employee-uuid"
        initialBlock="edit"
        jobId="job-uuid"
        onEvent={onEvent}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Edit compensation' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.EMPLOYEE_MANAGEMENT_COMPENSATION_EDIT_FORM_CANCELLED,
      undefined,
    )
  })

  it('opens the add-job form', async () => {
    server.use(
      handleGetEmployeeJobs(() => HttpResponse.json(buildEmployeeWithJobs({ scenario: 'noJobs' }))),
    )
    renderWithProviders(
      <CompensationFlow employeeId="employee-uuid" initialBlock="addJob" onEvent={onEvent} />,
    )

    expect(await screen.findByRole('heading', { name: 'Add a job' })).toBeInTheDocument()
  })

  it('opens the add-another-job form', async () => {
    server.use(
      handleGetEmployeeJobs(() =>
        HttpResponse.json(buildEmployeeWithJobs({ scenario: 'multiJob' })),
      ),
    )
    renderWithProviders(
      <CompensationFlow
        employeeId="employee-uuid"
        initialBlock="addAnotherJob"
        onEvent={onEvent}
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Add another job' })).toBeInTheDocument()
  })

  it('opens the history view and forwards its closed event', async () => {
    server.use(
      handleGetEmployeeJobs(() =>
        HttpResponse.json(buildEmployeeWithJobs({ scenario: 'compensationHistory' })),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <CompensationFlow employeeId="employee-uuid" initialBlock="history" onEvent={onEvent} />,
      { unstableFeatures: { compensationHistory: true } },
    )

    expect(
      await screen.findByRole('heading', { name: 'Compensation history', level: 2 }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Back/ }))

    expect(onEvent).toHaveBeenCalledWith(
      componentEvents.EMPLOYEE_MANAGEMENT_COMPENSATION_HISTORY_CLOSED,
      { employeeId: 'employee-uuid' },
    )
  })
})
