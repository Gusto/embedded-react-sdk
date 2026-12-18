import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { OnboardingFlow } from './OnboardingFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.OnboardingFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.ContractorList')
    })

    it('overrides text on the contractor list', async () => {
      renderWithProviders(
        <OnboardingFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Contractor.ContractorList': { title: 'Your contractors' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Your contractors' })).toBeInTheDocument()
    })
  })
})
