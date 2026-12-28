import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { DashboardFlow } from './DashboardFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.DashboardFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.Management.Profile')
    })

    it('overrides text on the profile card', async () => {
      renderWithProviders(
        <DashboardFlow
          contractorId="contractor-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Contractor.Management.Profile': { title: 'Contractor identity' } } }}
        />,
      )

      expect(
        await screen.findByRole('heading', { name: 'Contractor identity' }),
      ).toBeInTheDocument()
    })
  })
})
