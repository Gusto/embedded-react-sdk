import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { ViewPaymentFlow } from './ViewPaymentFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.ViewPaymentFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.Payments.PaymentHistory')
    })

    it('overrides text on the payment history screen', async () => {
      renderWithProviders(
        <ViewPaymentFlow
          paymentId="payment-group-123"
          onEvent={() => {}}
          dictionary={{
            en: { 'Contractor.Payments.PaymentHistory': { title: 'Payment group overview' } },
          }}
        />,
      )

      expect(
        await screen.findByRole('heading', { name: 'Payment group overview' }),
      ).toBeInTheDocument()
    })
  })
})
