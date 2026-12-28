import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { OnboardingFlow } from './OnboardingFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('CompanyOnboarding.OnboardingFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Company.OnboardingOverview')
    })

    it('overrides text on the onboarding overview', async () => {
      renderWithProviders(
        <OnboardingFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{
            en: { 'Company.OnboardingOverview': { initialSetupTitle: 'Welcome to payroll setup' } },
          }}
        />,
      )

      expect(
        await screen.findByRole('heading', { name: 'Welcome to payroll setup' }),
      ).toBeInTheDocument()
    })
  })
})
