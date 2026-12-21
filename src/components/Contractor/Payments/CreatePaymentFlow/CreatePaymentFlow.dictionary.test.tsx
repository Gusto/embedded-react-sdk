import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { CreatePaymentFlow } from './CreatePaymentFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.CreatePaymentFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.Payments.CreatePayment')
    })

    it('overrides text on the create payment screen', async () => {
      renderWithProviders(
        <CreatePaymentFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{
            en: { 'Contractor.Payments.CreatePayment': { title: 'Run contractor payment' } },
          }}
        />,
      )

      expect(
        await screen.findByRole('heading', { name: 'Run contractor payment' }),
      ).toBeInTheDocument()
    })
  })
})
