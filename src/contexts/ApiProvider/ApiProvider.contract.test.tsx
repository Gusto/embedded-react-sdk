import type { ReactNode } from 'react'
import { renderHook } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { useGustoEmbeddedContext } from '@gusto/embedded-api/react-query/_context'
import { earningTypesList } from '@gusto/embedded-api/funcs/earningTypesList'
import { informationRequestsGetInformationRequests } from '@gusto/embedded-api/funcs/informationRequestsGetInformationRequests'
import { payrollsPrepare } from '@gusto/embedded-api/funcs/payrollsPrepare'
import { payrollsGet } from '@gusto/embedded-api/funcs/payrollsGet'
import { paySchedulesGetAll } from '@gusto/embedded-api/funcs/paySchedulesGetAll'
import { paySchedulesPreviewAssignment } from '@gusto/embedded-api/funcs/paySchedulesPreviewAssignment'
import { ApiProvider } from './ApiProvider'
import { API_BASE_URL } from '@/test/constants'
import { server } from '@/test/mocks/server'

const companyId = 'company-1'
const companyUrl = `${API_BASE_URL}/v1/companies/${companyId}`
const wrapper = ({ children }: { children: ReactNode }) => (
  <ApiProvider url={API_BASE_URL}>{children}</ApiProvider>
)

const createClient = () => renderHook(() => useGustoEmbeddedContext(), { wrapper }).result.current

describe('ApiProvider generated operation contracts', () => {
  it('decodes unknown earning categories through the registered adapter', async () => {
    server.use(
      http.get(`${companyUrl}/earning_types`, () =>
        HttpResponse.json({
          custom: [{ uuid: 'earning-1', name: 'Bonus', category: 'FlatSumBonus', active: true }],
        }),
      ),
    )

    const result = await earningTypesList(createClient(), { companyId })

    expect(result).toMatchObject({
      ok: true,
      value: { earningTypeList: { custom: [{ uuid: 'earning-1', name: 'Bonus', active: true }] } },
    })
  })

  it('decodes unknown information-request enums through the registered adapter', async () => {
    server.use(
      http.get(`${companyUrl}/information_requests`, () =>
        HttpResponse.json([{ uuid: 'request-1', type: 'new_type', status: 'new_status' }]),
      ),
    )

    const result = await informationRequestsGetInformationRequests(createClient(), {
      companyUuid: companyId,
    })

    expect(result).toMatchObject({
      ok: true,
      value: {
        informationRequests: [{ uuid: 'request-1', type: null, status: 'pending_response' }],
      },
    })
  })

  it('decodes string deductions as numbers for the prepare operation', async () => {
    server.use(
      http.put(`${companyUrl}/payrolls/payroll-1/prepare`, () =>
        HttpResponse.json({
          employee_compensations: [
            { employee_uuid: 'employee-1', deductions: [{ name: 'Fixed', amount: '10.25' }] },
          ],
        }),
      ),
    )

    const result = await payrollsPrepare(createClient(), { companyId, payrollId: 'payroll-1' })

    expect(result).toMatchObject({
      ok: true,
      value: { payrollPrepared: { employeeCompensations: [{ deductions: [{ amount: 10.25 }] }] } },
    })
  })

  it('preserves show deduction strings and decodes unknown off-cycle reasons', async () => {
    server.use(
      http.get(`${companyUrl}/payrolls/payroll-1`, () =>
        HttpResponse.json({
          payroll_uuid: 'payroll-1',
          off_cycle: true,
          off_cycle_reason: 'Other',
          employee_compensations: [
            { employee_uuid: 'employee-1', deductions: [{ name: 'Fixed', amount: '10.25' }] },
          ],
        }),
      ),
    )

    const result = await payrollsGet(createClient(), { companyId, payrollId: 'payroll-1' })

    expect(result).toMatchObject({
      ok: true,
      value: {
        payrollShow: {
          offCycleReason: null,
          employeeCompensations: [{ deductions: [{ amount: '10.25' }] }],
        },
      },
    })
  })

  it('decodes a pay-schedule list with a null custom name', async () => {
    server.use(
      http.get(`${companyUrl}/pay_schedules`, () =>
        HttpResponse.json([
          { uuid: 'schedule-1', version: 'v1', frequency: 'Every week', custom_name: null },
        ]),
      ),
    )

    const result = await paySchedulesGetAll(createClient(), { companyId })

    expect(result).toMatchObject({
      ok: true,
      value: { payScheduleShowResponse: [{ uuid: 'schedule-1', frequency: 'Every week' }] },
    })
  })

  it('decodes an assignment preview with null pay periods', async () => {
    server.use(
      http.post(`${companyUrl}/pay_schedules/assignment_preview`, () =>
        HttpResponse.json({
          type: 'single',
          employee_changes: [
            { employee_uuid: 'employee-1', first_pay_period: null, transition_pay_period: null },
          ],
        }),
      ),
    )

    const result = await paySchedulesPreviewAssignment(createClient(), {
      companyId,
      payScheduleAssignmentBody: { type: 'single', defaultPayScheduleUuid: 'schedule-1' },
    })

    expect(result).toMatchObject({
      ok: true,
      value: {
        payScheduleAssignmentPreview: { employeeChanges: [{ employeeUuid: 'employee-1' }] },
      },
    })
  })
})
