import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { InformationRequestsFlow } from './InformationRequests'
import { server } from '@/test/mocks/server'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'
import {
  handleGetInformationRequests,
  handleSubmitInformationRequest,
} from '@/test/mocks/apis/information_requests'

const textRequest = {
  uuid: 'rfi-1',
  company_uuid: 'company-123',
  type: 'company_onboarding',
  status: 'pending_response',
  blocking_payroll: false,
  required_questions: [
    {
      question_uuid: 'q-1',
      question_text: 'Please respond with "Confirm".',
      response_type: 'text',
    },
  ],
}

describe('InformationRequests.InformationRequestsFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'InformationRequests')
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

    it('overrides the submission alert under the InformationRequests namespace', async () => {
      const user = userEvent.setup()
      server.use(
        handleGetInformationRequests(() => HttpResponse.json([textRequest])),
        handleSubmitInformationRequest(() =>
          HttpResponse.json({ ...textRequest, status: 'pending_review' }),
        ),
      )

      renderWithProviders(
        <InformationRequestsFlow
          companyId="company-123"
          onEvent={() => {}}
          dictionary={{
            en: {
              InformationRequests: {
                alerts: { informationRequestResponded: { title: 'Thanks, we got it' } },
              },
            },
          }}
        />,
      )

      const row = await screen.findByRole('row', { name: /Company Onboarding/ })
      await user.click(within(row).getByRole('button', { name: /^Respond/ }))
      await user.type(await screen.findByPlaceholderText('Your answer'), 'Confirm')
      await user.click(screen.getByRole('button', { name: 'Submit response' }))

      expect(await screen.findByText('Thanks, we got it')).toBeInTheDocument()
    })
  })
})
