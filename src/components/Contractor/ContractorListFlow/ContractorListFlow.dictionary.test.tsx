import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { ContractorListFlow } from './ContractorListFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.ContractorListFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.ManagementContractorList')
    })

    it('overrides text on the contractor list', async () => {
      renderWithProviders(
        <ContractorListFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Contractor.ManagementContractorList': { title: 'Vendors' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Vendors' })).toBeInTheDocument()
    })
  })
})
