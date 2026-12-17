import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { OffCycleFlow } from './OffCycleFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Payroll.OffCycleFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Payroll.OffCycleCreation')
    })

    it('overrides text on the creation step', async () => {
      renderWithProviders(
        <OffCycleFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Payroll.OffCycleCreation': { pageTitle: 'Extra payroll' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Extra payroll' })).toBeInTheDocument()
    })
  })
})
