import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { InformationRequestsFlow } from './InformationRequests'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('InformationRequests.InformationRequestsFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'InformationRequests.InformationRequestList')
    })

    it('overrides text on the request list', async () => {
      renderWithProviders(
        <InformationRequestsFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{
            en: { 'InformationRequests.InformationRequestList': { title: 'Open questions' } },
          }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Open questions' })).toBeInTheDocument()
    })
  })
})
