import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { OnboardingExecutionFlow } from './OnboardingExecutionFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('EmployeeOnboarding.OnboardingExecutionFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Employee.Profile')
    })

    it('overrides text on the profile step', async () => {
      renderWithProviders(
        <OnboardingExecutionFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Employee.Profile': { ssnLabel: 'Tax ID' } } }}
        />,
      )

      expect(await screen.findByLabelText(/Tax ID/)).toBeInTheDocument()
    })
  })
})
