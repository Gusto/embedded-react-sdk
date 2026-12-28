import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TimeOffFlow } from './TimeOffFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('TimeOff.TimeOffFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Company.TimeOff.TimeOffPolicies')
    })

    it('overrides text on the policy list', async () => {
      renderWithProviders(
        <TimeOffFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{
            en: { 'Company.TimeOff.TimeOffPolicies': { pageTitle: 'Leave policies' } },
          }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Leave policies' })).toBeInTheDocument()
    })
  })
})
