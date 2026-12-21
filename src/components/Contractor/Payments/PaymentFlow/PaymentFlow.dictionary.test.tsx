import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { PaymentFlow } from './PaymentFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.PaymentFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.Payments.PaymentsList')
    })

    it('overrides text on the payments list', async () => {
      renderWithProviders(
        <PaymentFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Contractor.Payments.PaymentsList': { title: 'Payouts' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Payouts' })).toBeInTheDocument()
    })
  })
})
