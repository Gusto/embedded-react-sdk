import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { HistoricalPaymentFlow } from './HistoricalPaymentFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('Contractor.HistoricalPaymentFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Contractor.Payments.CreateHistoricalPayment')
    })

    it('overrides text on the select step', async () => {
      renderWithProviders(
        <HistoricalPaymentFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{
            en: {
              'Contractor.Payments.CreateHistoricalPayment': {
                select: { heading: 'Log a past payment' },
              },
            },
          }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Log a past payment' })).toBeInTheDocument()
    })
  })
})
