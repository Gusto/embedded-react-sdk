import { HttpResponse, type HttpResponseResolver } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { employeeFormsGetPdf } from '@gusto/embedded-api/funcs/employeeFormsGetPdf'
import type * as EmployeeFormsGetPdfModule from '@gusto/embedded-api/funcs/employeeFormsGetPdf'
import { DocumentList } from './DocumentList'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { renderWithProviders } from '@/test-utils/renderWithProviders'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { handleGetEmployeeForms, handleGetEmployeeFormPdf } from '@/test/mocks/apis/employee_forms'
import { server } from '@/test/mocks/server'

vi.mock('@gusto/embedded-api/funcs/employeeFormsGetPdf', async importOriginal => {
  const actual = await importOriginal<typeof EmployeeFormsGetPdfModule>()
  return { ...actual, employeeFormsGetPdf: vi.fn(actual.employeeFormsGetPdf) }
})

describe('DocumentList', () => {
  let anchorClickSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    setupApiTestMocks()
    anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    server.use(
      handleGetEmployeeForms(() =>
        HttpResponse.json([
          {
            uuid: 'form-dda',
            title: 'Employee Direct Deposit Authorization',
            name: 'employee_direct_deposit',
            description:
              'This document authorizes Gusto to transfer money to and from your bank account.',
            requires_signing: true,
          },
          {
            uuid: 'form-unknown',
            title: 'Some Unrecognized Form',
            name: 'some_unrecognized_form',
            description: 'This description comes straight from the API.',
            requires_signing: false,
          },
        ]),
      ),
    )
  })

  describe('viewing a signed form', () => {
    it('shows the view action only for forms that no longer require signing', async () => {
      renderWithProviders(<DocumentList employeeId="employee-123" onEvent={() => {}} />)

      await waitFor(() => {
        expect(screen.getByText('Some Unrecognized Form')).toBeInTheDocument()
      })

      expect(screen.getAllByRole('button', { name: 'View' })).toHaveLength(1)
    })

    it('fetches the pdf url and opens it in an isolated tab when the view action is selected', async () => {
      const pdfResolver = vi.fn<HttpResponseResolver>(() =>
        HttpResponse.json({ uuid: 'form-unknown', document_url: 'https://example.com/form.pdf' }),
      )
      server.use(handleGetEmployeeFormPdf(pdfResolver))

      const user = userEvent.setup()
      renderWithProviders(<DocumentList employeeId="employee-123" onEvent={() => {}} />)

      await user.click(await screen.findByRole('button', { name: 'View' }))

      await waitFor(() => {
        expect(anchorClickSpy).toHaveBeenCalledTimes(1)
      })
      expect(pdfResolver).toHaveBeenCalledTimes(1)
      expect(anchorClickSpy.mock.contexts[0]).toMatchObject({
        href: 'https://example.com/form.pdf',
        target: '_blank',
        rel: 'noopener noreferrer',
      })
    })

    it('shows an inline error without reporting to observability when the pdf request fails', async () => {
      server.use(
        handleGetEmployeeFormPdf(() =>
          HttpResponse.json(
            {
              errors: [
                {
                  error_key: 'request',
                  category: 'not_found',
                  message: 'The requested resource was not found.',
                },
              ],
            },
            { status: 404 },
          ),
        ),
      )
      const onError = vi.fn()
      const user = userEvent.setup()

      render(
        <GustoTestProvider observability={{ onError }}>
          <DocumentList employeeId="employee-123" onEvent={() => {}} />
        </GustoTestProvider>,
      )

      await user.click(await screen.findByRole('button', { name: 'View' }))

      expect(
        await screen.findByText('Could not open this document, try again later.'),
      ).toBeInTheDocument()
      expect(onError).not.toHaveBeenCalled()
      expect(anchorClickSpy).not.toHaveBeenCalled()
    })

    it('shows an inline error and reports to observability when fetching the pdf throws', async () => {
      vi.mocked(employeeFormsGetPdf).mockRejectedValueOnce(new Error('boom'))
      const onError = vi.fn()
      const user = userEvent.setup()

      render(
        <GustoTestProvider observability={{ onError }}>
          <DocumentList employeeId="employee-123" onEvent={() => {}} />
        </GustoTestProvider>,
      )

      await user.click(await screen.findByRole('button', { name: 'View' }))

      expect(
        await screen.findByText('Could not open this document, try again later.'),
      ).toBeInTheDocument()
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'internal_error', message: 'boom' }),
      )
    })
  })

  describe('form description overrides', () => {
    it('renders the API-provided description for a known form name with no override', async () => {
      renderWithProviders(<DocumentList employeeId="employee-123" onEvent={() => {}} />)

      await waitFor(() => {
        expect(
          screen.getByText(
            'This document authorizes Gusto to transfer money to and from your bank account.',
          ),
        ).toBeInTheDocument()
      })
    })

    it('renders the API-provided description for a form name outside the known catalog', async () => {
      renderWithProviders(<DocumentList employeeId="employee-123" onEvent={() => {}} />)

      await waitFor(() => {
        expect(
          screen.getByText('This description comes straight from the API.'),
        ).toBeInTheDocument()
      })
    })

    // Registers a partner dictionary override on the shared i18next instance, which persists
    // for the rest of this file's test run — keep this the last test in the describe block so
    // it doesn't bleed into the "no override" assertions above.
    it('renders the dictionary override when one is provided for a known form name', async () => {
      renderWithProviders(
        <DocumentList
          employeeId="employee-123"
          onEvent={() => {}}
          dictionary={{
            en: {
              forms: {
                employee_direct_deposit: {
                  description:
                    'This document authorizes [Partner] to transfer money to and from your bank account.',
                },
              },
            },
          }}
        />,
      )

      await waitFor(() => {
        expect(
          screen.getByText(
            'This document authorizes [Partner] to transfer money to and from your bank account.',
          ),
        ).toBeInTheDocument()
      })
      expect(
        screen.queryByText(
          'This document authorizes Gusto to transfer money to and from your bank account.',
        ),
      ).not.toBeInTheDocument()
    })
  })
})
