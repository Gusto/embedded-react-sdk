import { describe, it, expect, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { parsePaymentSpeedDays, useCompanyPaymentSpeed } from './useCompanyPaymentSpeed'
import { API_VERSION } from '@/contexts/ApiProvider/apiVersion'
import { createSdkQueryClient } from '@/contexts/ApiProvider/createSdkQueryClient'
import { GustoProvider } from '@/contexts'
import { API_BASE_URL } from '@/test/constants'
import { server } from '@/test/mocks/server'

describe('parsePaymentSpeedDays', () => {
  it('should return 1 for "1-day"', () => {
    expect(parsePaymentSpeedDays('1-day')).toBe(1)
  })

  it('should return 2 for "2-day"', () => {
    expect(parsePaymentSpeedDays('2-day')).toBe(2)
  })

  it('should return 4 for "4-day"', () => {
    expect(parsePaymentSpeedDays('4-day')).toBe(4)
  })

  it('should return default of 2 when undefined', () => {
    expect(parsePaymentSpeedDays(undefined)).toBe(2)
  })

  it('should return default for invalid format', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(parsePaymentSpeedDays('fast' as any)).toBe(2)
  })

  it('should return default for negative value', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(parsePaymentSpeedDays('-1-day' as any)).toBe(2)
  })

  it('should return default for zero', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(parsePaymentSpeedDays('0-day' as any)).toBe(2)
  })
})

describe('useCompanyPaymentSpeed', () => {
  it('retains the default on 422 and uses the configured speed after refetch', async () => {
    let failing = true
    const paymentConfigsResolver = vi.fn<HttpResponseResolver>(({ request }) => {
      expect(request.headers.get('X-Gusto-API-Version')).toBe(API_VERSION)
      return failing
        ? HttpResponse.json(
            {
              errors: [
                {
                  error_key: 'base',
                  category: 'invalid_attribute_value',
                  message:
                    'Non-embedded company is not eligible for payment configuration. This company has not completed migration to partner-managed payroll.',
                },
              ],
            },
            { status: 422 },
          )
        : HttpResponse.json({ payment_speed: '4-day', fast_payment_limit: '5000' })
    })
    server.use(
      http.get(
        `${API_BASE_URL}/v1/companies/:company_uuid/payment_configs`,
        paymentConfigsResolver,
      ),
    )
    const queryClient = createSdkQueryClient()
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(GustoProvider, { queryClient, config: { baseUrl: API_BASE_URL } }, children)
    const { result } = renderHook(() => useCompanyPaymentSpeed('company-123'), { wrapper })
    await waitFor(() => {
      expect(
        queryClient
          .getQueryCache()
          .getAll()
          .some(query => query.state.status === 'error'),
      ).toBe(true)
    })
    expect(result.current).toEqual({ paymentSpeed: undefined, paymentSpeedDays: 2 })
    expect(paymentConfigsResolver).toHaveBeenCalledTimes(1)

    failing = false
    await act(async () => {
      await queryClient.refetchQueries()
    })

    await waitFor(() => {
      expect(result.current).toEqual({ paymentSpeed: '4-day', paymentSpeedDays: 4 })
    })
    expect(paymentConfigsResolver).toHaveBeenCalledTimes(2)
  })
})
