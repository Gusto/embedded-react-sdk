import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { DismissalFlow } from './DismissalFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Payroll.DismissalFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Payroll.Dismissal')
    })

    it('overrides text on the pay period step', async () => {
      renderWithProviders(
        <DismissalFlow
          companyId="company-123"
          employeeId="employee-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Payroll.Dismissal': { pageTitle: 'Final payroll' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Final payroll' })).toBeInTheDocument()
    })
  })
})
