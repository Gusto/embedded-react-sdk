import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { PayrollFlow } from './PayrollFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Payroll.PayrollFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Payroll.PayrollList')
    })

    it('overrides text on the payroll list', async () => {
      renderWithProviders(
        <PayrollFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Payroll.PayrollList': { title: 'Next payrolls' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Next payrolls' })).toBeInTheDocument()
    })
  })
})
