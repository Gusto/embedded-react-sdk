import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { DashboardFlow } from './DashboardFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('EmployeeManagement.DashboardFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Employee.Management.Profile')
    })

    it('overrides text on the profile card', async () => {
      renderWithProviders(
        <DashboardFlow
          employeeId="employee-123"
          onEvent={() => {}}
          dictionary={{ en: { 'Employee.Management.Profile': { title: 'Personal details' } } }}
        />,
      )

      expect(await screen.findByRole('heading', { name: 'Personal details' })).toBeInTheDocument()
    })
  })
})
