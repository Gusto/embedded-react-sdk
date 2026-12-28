import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { TerminationFlow } from './TerminationFlow'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { SDKI18next } from '@/contexts/GustoProvider/SDKI18next'

describe('EmployeeManagement.TerminationFlow', () => {
  beforeEach(() => {
    setupApiTestMocks()
  })

  describe('dictionary', () => {
    afterEach(() => {
      SDKI18next.removeResourceBundle('en', 'Employee.Terminations.TerminateEmployee')
    })

    it('overrides an interpolated heading on the first step', async () => {
      renderWithProviders(
        <TerminationFlow
          companyId="company-123"
          employeeId="employee-123"
          onEvent={() => {}}
          dictionary={{
            en: {
              'Employee.Terminations.TerminateEmployee': { title: 'Offboard {{employeeName}}' },
            },
          }}
        />,
      )

      expect(
        await screen.findByRole('heading', { name: 'Offboard Isom Jaskolski' }),
      ).toBeInTheDocument()
    })
  })
})
