import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, type HttpResponseResolver } from 'msw'
import { EditCompensation } from './EditCompensation'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { getMinimumWages } from '@/test/mocks/apis/company_locations'
import {
  handleGetEmployeeJobs,
  handleUpdateEmployeeJob,
  handleUpdateEmployeeCompensation,
} from '@/test/mocks/apis/employees'
import { buildJob } from '@/test/factories/jobsAndCompensations'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { mockUseContainerBreakpoints } from '@/test/setup'
import { componentEvents } from '@/shared/constants'

const PROCESSED_COMPENSATION_MESSAGE =
  'Compensation has already been processed on payroll. It is no longer modifiable.'

describe('EditCompensation', () => {
  beforeEach(() => {
    mockUseContainerBreakpoints.mockReturnValue(['base'])
    setupApiTestMocks()
    server.use(getMinimumWages)
  })

  describe('when the compensation PUT is rejected because it was already processed on payroll', () => {
    const job = buildJob({
      uuid: 'job-uuid',
      version: 'job-version-456',
      primary: true,
      title: 'My Job',
      flsaStatus: 'Exempt',
      paymentUnit: 'Year',
      rate: '100000.00',
    })

    it('emits job updated with the pre-edit compensation, never completes, and reports the failure to observability', async () => {
      const user = userEvent.setup()
      const onEvent = vi.fn()
      const observability = { onError: vi.fn(), onMetric: vi.fn() }
      const updateJobResolver = vi.fn<HttpResponseResolver>(() => HttpResponse.json(job))
      const updateCompensationResolver = vi.fn<HttpResponseResolver>(() =>
        HttpResponse.json(
          {
            errors: [
              {
                error_key: 'base',
                category: 'invalid_operation',
                message: PROCESSED_COMPENSATION_MESSAGE,
              },
            ],
          },
          { status: 422 },
        ),
      )

      server.use(
        handleGetEmployeeJobs(() => HttpResponse.json([job])),
        handleUpdateEmployeeJob(updateJobResolver),
        handleUpdateEmployeeCompensation(updateCompensationResolver),
      )

      render(
        <GustoTestProvider observability={observability}>
          <EditCompensation
            employeeId="employee-uuid"
            currentJobId="job-uuid"
            startDate="2024-12-24"
            title="Edit compensation"
            submitCtaLabel="Save"
            onEvent={onEvent}
          />
        </GustoTestProvider>,
      )

      const wageInput = await screen.findByLabelText('Wage')
      await user.clear(wageInput)
      await user.type(wageInput, '135000')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText(PROCESSED_COMPENSATION_MESSAGE)).toBeInTheDocument()

      expect(updateJobResolver).toHaveBeenCalledTimes(1)
      expect(updateCompensationResolver).toHaveBeenCalledTimes(1)

      expect(onEvent.mock.calls.map(([eventName]) => eventName)).toEqual([
        componentEvents.EMPLOYEE_JOB_UPDATED,
      ])
      expect(onEvent).toHaveBeenCalledWith(
        componentEvents.EMPLOYEE_JOB_UPDATED,
        expect.objectContaining({
          rate: '100000.00',
          compensations: [expect.objectContaining({ rate: '100000.00' })],
        }),
      )

      await waitFor(() => {
        expect(observability.onError).toHaveBeenCalledWith(
          expect.objectContaining({
            category: 'api_error',
            componentName: 'CompensationForm',
            fieldErrors: [expect.objectContaining({ message: PROCESSED_COMPENSATION_MESSAGE })],
          }),
        )
      })
      expect(observability.onMetric).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'sdk.form.submit_duration',
          tags: { status: 'error', component: 'CompensationForm' },
        }),
      )
      expect(observability.onMetric).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'sdk.form.submit_duration',
          tags: { status: 'success', component: 'JobForm' },
        }),
      )
    })
  })
})
