import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { PayrollExecutionFlow } from './PayrollExecutionFlow'
import { server } from '@/test/mocks/server'
import {
  buildPayrollConfigurationHandlers,
  mockPayrollData,
} from '@/components/Payroll/PayrollConfiguration/__fixtures__/payrollConfigurationMocks'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Payroll.PayrollExecutionFlow', () => {
  beforeEach(() => {
    server.use(...buildPayrollConfigurationHandlers({ getPayrollData: () => mockPayrollData }))
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Payroll.PayrollConfiguration')
    })

    it('overrides text on the configuration step', async () => {
      renderWithProviders(
        <PayrollExecutionFlow
          companyId="company-123"
          payrollId="payroll-uuid-1"
          onEvent={() => {}}
          dictionary={{ en: { 'Payroll.PayrollConfiguration': { pageTitle: 'Review hours' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Review hours' })).toBeInTheDocument()
    })
  })
})
