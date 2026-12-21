import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { SelfOnboardingFlow } from './SelfOnboardingFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.SelfOnboardingFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.Landing')
    })

    it('overrides an interpolated heading on the landing screen', async () => {
      renderWithProviders(
        <SelfOnboardingFlow
          companyId="company-123"
          contractorId="contractor-123"
          onEvent={() => {}}
          dictionary={{
            en: {
              'Contractor.Landing': {
                landingSubtitle: 'Hi {{contractorName}}, let us get you set up',
              },
            },
          }}
        />,
      )

      expect(
        await screen.findByRole('heading', { name: 'Hi Kory, let us get you set up' }),
      ).toBeInTheDocument()
    })
  })
})
