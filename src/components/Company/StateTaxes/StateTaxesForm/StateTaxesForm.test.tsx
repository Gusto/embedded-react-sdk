import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, type HttpResponseResolver } from 'msw'
import { StateTaxesForm } from './StateTaxesForm'
import { setupApiTestMocks } from '@/test/mocks/apiServer'
import { componentEvents } from '@/shared/constants'
import { GustoTestProvider } from '@/test/GustoTestApiProvider'
import { server } from '@/test/mocks/server'
import { API_BASE_URL } from '@/test/constants'
import { buildConditionalTaxRequirementSet } from '@/test/factories/conditionalTaxRequirements'
import { GustoProvider } from '@/contexts'
import { createSdkQueryClient } from '@/contexts/ApiProvider/createSdkQueryClient'
import type { ButtonProps } from '@/components/Common/UI/Button/ButtonTypes'
import { requireDefined } from '@/test-utils/assertions'

describe('StateTaxesForm', () => {
  const onEvent = vi.fn()
  const user = userEvent.setup()

  describe('Georgia State Tax Form', () => {
    beforeEach(() => {
      setupApiTestMocks()
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="GA" onEvent={onEvent} />
        </GustoTestProvider>,
      )
    })

    it('renders state tax form', async () => {
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument()
      })
    })

    it('displays tax rate as percentage (decimal 0.05 renders as 5)', async () => {
      const taxRateField = await screen.findByLabelText(/Tax Rate/i)
      expect(taxRateField).toHaveValue('5')
    })

    it('submits successfully with pre-populated percentage data', async () => {
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument()
      })

      const submitButton = await screen.findByRole('button', { name: /Save/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })
    })

    it('fires cancel event when cancel button is clicked', async () => {
      const cancelButton = await screen.findByRole('button', { name: /Cancel/i })
      await user.click(cancelButton)

      expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL)
    })
  })

  // Regression: effectiveFrom ("2022-01-01") must render as "January 1, 2022",
  // not "December 31, 2021". Forcing a US timezone reproduces the bug
  // regardless of the timezone the test happens to run in.
  describe('Effective date display in a timezone behind UTC', () => {
    const originalTz = process.env.TZ

    beforeEach(() => {
      process.env.TZ = 'America/Los_Angeles'
      setupApiTestMocks()
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="GA" onEvent={onEvent} />
        </GustoTestProvider>,
      )
    })

    afterEach(() => {
      process.env.TZ = originalTz
    })

    it('renders the effectiveFrom date without an off-by-one shift', async () => {
      const matches = await screen.findAllByText('Effective: January 1, 2022')
      expect(matches.length).toBeGreaterThan(0)
    })
  })

  // Regression: pressing Enter in a field must submit the form, not cancel it.
  // The bug only surfaces when the partner supplies a Button that renders a
  // native <button> (whose default type is "submit"): with the Cancel button
  // rendered first and missing type="button", the browser's implicit form
  // submission activates Cancel instead of submitting. This override reproduces
  // that partner setup; the SDK's built-in react-aria Button already forces
  // type="button" and would mask the regression.
  describe('Enter key submits with a native-button component override', () => {
    const onEvent = vi.fn()
    const user = userEvent.setup()

    const NativeButton = ({ children, onClick, type, isDisabled }: ButtonProps) => (
      <button type={type} onClick={onClick} disabled={isDisabled}>
        {children}
      </button>
    )

    beforeEach(() => {
      onEvent.mockReset()
      setupApiTestMocks()
      render(
        <GustoProvider
          config={{ baseUrl: API_BASE_URL }}
          queryClient={createSdkQueryClient()}
          components={{ Button: NativeButton }}
        >
          <StateTaxesForm companyId="company-123" state="GA" onEvent={onEvent} />
        </GustoProvider>,
      )
    })

    it('submits the form when Enter is pressed in a field instead of cancelling', async () => {
      const taxRateField = await screen.findByLabelText(/Tax Rate/i)
      await user.click(taxRateField)
      await user.keyboard('{Enter}')

      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })
      expect(onEvent).not.toHaveBeenCalledWith(componentEvents.CANCEL)
    })
  })

  describe('Washington State Tax Form', () => {
    beforeEach(() => {
      setupApiTestMocks()
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="WA" onEvent={onEvent} />
        </GustoTestProvider>,
      )
    })

    it('renders registration fields', async () => {
      await waitFor(() => {
        expect(screen.getByLabelText(/Unified Business ID/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/Participation Activation Code/i)).toBeInTheDocument()
      })
    })

    it('hides applicable_if-gated rate fields until the radio is toggled', async () => {
      const useDefaultRadioYes = await screen.findByRole('radio', { name: /^Yes$/ })
      expect(useDefaultRadioYes).toBeChecked()
      expect(screen.queryByLabelText(/Unemployment Insurance Rate/i)).toBeNull()

      const useDefaultRadioNo = screen.getByRole('radio', {
        name: /No, my agency gave me new rates/i,
      })
      await user.click(useDefaultRadioNo)

      await waitFor(() => {
        expect(screen.getByLabelText(/Unemployment Insurance Rate/i)).toBeInTheDocument()
      })
    })

    it('renders workers compensation rate fields', async () => {
      await waitFor(() => {
        expect(screen.getByLabelText(/Hourly Rate/i)).toBeInTheDocument()
        expect(screen.getByLabelText(/Employee Withholding/i)).toBeInTheDocument()
      })
    })

    it('submits successfully with empty optional fields without validation blocking', async () => {
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument()
      })

      const submitButton = await screen.findByRole('button', { name: /Save/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })
    })

    it('does not render non-editable requirements', async () => {
      await waitFor(() => {
        expect(screen.getByLabelText(/Unified Business ID/i)).toBeInTheDocument()
      })
      expect(screen.queryByLabelText(/Legacy Read-Only Identifier/i)).toBeNull()
      expect(screen.queryByText(/Legacy Read-Only Identifier/i)).toBeNull()
    })

    it('omits non-editable requirements from the submit payload', async () => {
      let capturedBody: unknown = null
      server.use(
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`,
          async ({ request }) => {
            capturedBody = await request.json()
            return HttpResponse.json({})
          },
        ),
      )

      const submitButton = await screen.findByRole('button', { name: /Save/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })

      const body = capturedBody as {
        requirement_sets: Array<{
          key: string
          requirements: Array<{ key: string; value: string }>
        }>
      }
      const submittedKeys = body.requirement_sets.flatMap(rs => rs.requirements.map(r => r.key))
      expect(submittedKeys).not.toContain('legacy_read_only_field')
    })

    it('submits workers compensation rate values entered by the user', async () => {
      let capturedBody: unknown = null
      server.use(
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`,
          async ({ request }) => {
            capturedBody = await request.json()
            return HttpResponse.json({})
          },
        ),
      )

      const hourlyRateInput = await screen.findByLabelText(/Hourly Rate/i)
      await user.type(hourlyRateInput, '5.25')

      const employeeWithholdingInput = await screen.findByLabelText(/Employee Withholding/i)
      await user.type(employeeWithholdingInput, '0.5')

      const submitButton = await screen.findByRole('button', { name: /Save/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })

      const body = capturedBody as {
        requirement_sets: Array<{
          key: string
          requirements: Array<{ key: string; value: string }>
        }>
      }
      const wcSet = body.requirement_sets.find(rs => rs.key === 'workerscompensationrates')
      expect(wcSet).toBeDefined()
      expect(wcSet?.requirements).toEqual(
        expect.arrayContaining([
          { key: 'wa_wc_hourly_rate|010103', value: '5.25' },
          { key: 'wa_wc_employee_withholding|010103', value: '0.5' },
        ]),
      )
    })
  })

  // Regression: a state's plain (non-scheduling) GET response can return two requirement sets
  // sharing the same `key` — e.g. a currently-effective period and an already-scheduled future
  // period for "taxrates". Each rendered section must bind to its own form state, not share one.
  describe('State with two requirement sets sharing the same key', () => {
    beforeEach(() => {
      setupApiTestMocks()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json({
            company_uuid: 'company-123',
            state: 'CA',
            requirement_sets: [
              {
                state: 'CA',
                key: 'taxrates',
                label: 'Tax Rates',
                effective_from: '2026-01-01',
                requirements: [
                  {
                    key: 'rate-uuid',
                    label: 'Unemployment tax rate',
                    value: '0.02',
                    editable: true,
                    metadata: {
                      type: 'tax_rate',
                      validation: { type: 'min_max', min: '0.015', max: '0.062' },
                    },
                  },
                ],
              },
              {
                state: 'CA',
                key: 'taxrates',
                label: 'Tax Rates',
                effective_from: '2026-04-01',
                requirements: [
                  {
                    key: 'rate-uuid',
                    label: 'Unemployment tax rate',
                    value: '0.02',
                    editable: true,
                    metadata: {
                      type: 'tax_rate',
                      validation: { type: 'min_max', min: '0.015', max: '0.062' },
                    },
                  },
                ],
              },
            ],
          }),
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CA" onEvent={onEvent} />
        </GustoTestProvider>,
      )
    })

    it('renders each set as an independent field, not a linked pair', async () => {
      const user = userEvent.setup()
      const fields = await screen.findAllByLabelText(/Unemployment tax rate/i)
      expect(fields).toHaveLength(2)
      const [januarySet, aprilSet] = fields

      await user.clear(requireDefined(januarySet))
      await user.type(requireDefined(januarySet), '3')
      await user.tab()

      expect(aprilSet).toHaveValue('2')
    })

    it('submits both sets with their own independently-edited values', async () => {
      const user = userEvent.setup()
      let capturedBody: unknown = null
      server.use(
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`,
          async ({ request }) => {
            capturedBody = await request.json()
            return HttpResponse.json({})
          },
        ),
      )

      const [januarySet, aprilSet] = await screen.findAllByLabelText(/Unemployment tax rate/i)
      await user.clear(requireDefined(januarySet))
      await user.type(requireDefined(januarySet), '3')
      await user.tab()
      await user.clear(requireDefined(aprilSet))
      await user.type(requireDefined(aprilSet), '4')
      await user.tab()

      const submitButton = await screen.findByRole('button', { name: /Save/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })

      const body = capturedBody as {
        requirement_sets: Array<{
          effective_from: string
          requirements: Array<{ key: string; value: string }>
        }>
      }
      expect(body.requirement_sets).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            effective_from: '2026-01-01',
            requirements: [{ key: 'rate-uuid', value: '0.03' }],
          }),
          expect.objectContaining({
            effective_from: '2026-04-01',
            requirements: [{ key: 'rate-uuid', value: '0.04' }],
          }),
        ]),
      )
    })
  })

  // SDK-1142: gws-flows resolves applicable_if against a non-editable sibling's fetched value
  // before rendering (TaxRequirements::Edit.prepare_requirements) instead of leaving it to be
  // resolved against live, editable form state — which a non-editable sibling never joins.
  describe('Requirement gated on a non-editable sibling', () => {
    function mockRequirementSet(requirements: Record<string, unknown>[]) {
      setupApiTestMocks()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json({
            company_uuid: 'company-123',
            state: 'CA',
            requirement_sets: [
              {
                state: 'CA',
                key: 'setA',
                label: 'Set A',
                effective_from: null,
                requirements,
              },
            ],
          }),
        ),
      )
    }

    it('always shows the dependent field when the non-editable gate already satisfies the constraint', async () => {
      mockRequirementSet([
        {
          key: 'gate',
          applicable_if: [],
          label: 'Gate',
          value: 'v2',
          metadata: { type: 'text' },
          editable: false,
        },
        {
          key: 'dependent',
          applicable_if: [{ key: 'gate', value: 'v2' }],
          label: 'Dependent Field',
          value: null,
          metadata: { type: 'text' },
          editable: true,
        },
      ])
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CA" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      expect(await screen.findByLabelText(/Dependent Field/i)).toBeInTheDocument()
      expect(screen.queryByLabelText(/^Gate$/i)).toBeNull()
    })

    it('never shows the dependent field when the non-editable gate does not satisfy the constraint', async () => {
      mockRequirementSet([
        {
          key: 'gate',
          applicable_if: [],
          label: 'Gate',
          value: 'other',
          metadata: { type: 'text' },
          editable: false,
        },
        {
          key: 'dependent',
          applicable_if: [{ key: 'gate', value: 'v2' }],
          label: 'Dependent Field',
          value: null,
          metadata: { type: 'text' },
          editable: true,
        },
      ])
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CA" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument()
      })
      expect(screen.queryByLabelText(/Dependent Field/i)).toBeNull()
    })
  })

  // SDK-1142: gws-flows' edit page drops a requirement set entirely when nothing in it survives
  // applicable_if/editable resolution (TaxRequirements::Edit.set_editable?), rather than rendering
  // an orphaned section heading over an empty field list.
  describe('Fully non-editable requirement sets', () => {
    it('hides the section heading for a set with nothing editable, while other sections still render', async () => {
      setupApiTestMocks()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json({
            company_uuid: 'company-123',
            state: 'CA',
            requirement_sets: [
              {
                state: 'CA',
                key: 'registrations',
                label: 'Registrations',
                effective_from: null,
                requirements: [
                  {
                    key: 'reg1',
                    applicable_if: [],
                    label: 'Registration Field',
                    value: null,
                    metadata: { type: 'text' },
                    editable: true,
                  },
                ],
              },
              {
                state: 'CA',
                key: 'nonEditableSet',
                label: 'Non Editable Section',
                effective_from: null,
                requirements: [
                  {
                    key: 'ne1',
                    applicable_if: [],
                    label: 'Non Editable Field',
                    value: 'x',
                    metadata: { type: 'text' },
                    editable: false,
                  },
                ],
              },
            ],
          }),
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CA" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      expect(await screen.findByLabelText(/Registration Field/i)).toBeInTheDocument()
      expect(screen.queryByText(/Non Editable Section/i)).toBeNull()
    })

    it('shows an empty-state message and a working Cancel action when no set has anything editable', async () => {
      setupApiTestMocks()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json({
            company_uuid: 'company-123',
            state: 'CA',
            requirement_sets: [
              {
                state: 'CA',
                key: 'nonEditableSet',
                label: 'Non Editable Section',
                effective_from: null,
                requirements: [
                  {
                    key: 'ne1',
                    applicable_if: [],
                    label: 'Non Editable Field',
                    value: 'x',
                    metadata: { type: 'text' },
                    editable: false,
                  },
                ],
              },
            ],
          }),
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CA" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      expect(await screen.findByText(/No editable requirements/i)).toBeInTheDocument()

      const cancelButton = screen.getByRole('button', { name: /Cancel/i })
      await user.click(cancelButton)
      expect(onEvent).toHaveBeenCalledWith(componentEvents.CANCEL)
    })
  })

  // SDK-1180: submitting a requirement set (e.g. Registrations) with required fields left blank
  // returns a `requirement_sets`/`nested_errors` error with no leaf detail — the SDK must show a
  // friendly, actionable message naming the incomplete section, not the raw API error payload.
  describe('Incomplete requirement set error', () => {
    it('shows a friendly message naming the incomplete section instead of the raw API error', async () => {
      setupApiTestMocks()
      server.use(
        http.put(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json(
            {
              errors: [
                {
                  error_key: 'requirement_sets',
                  category: 'nested_errors',
                  metadata: { key: 'registrations', state: 'CO' },
                  errors: [],
                },
              ],
            },
            { status: 422 },
          ),
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CO" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      const submitButton = await screen.findByRole('button', { name: /Save/i })
      await user.click(submitButton)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Registrations for CO is incomplete')
      expect(alert).not.toHaveTextContent('API error occurred')
      expect(onEvent).not.toHaveBeenCalledWith(componentEvents.COMPANY_STATE_TAX_UPDATED)
    })

    it('shows the server message on the offending field when a value is invalid', async () => {
      setupApiTestMocks()
      server.use(
        http.put(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json(
            {
              errors: [
                {
                  error_key: 'requirement_sets',
                  category: 'nested_errors',
                  metadata: { key: 'registrations', effective_from: null, state: 'CO' },
                  errors: [
                    {
                      error_key: 'requirements',
                      category: 'nested_errors',
                      metadata: { key: 'cdle-account-number' },
                      errors: [
                        {
                          error_key: 'value',
                          category: 'invalid_attribute_value',
                          message: 'ID format is invalid.',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            { status: 422 },
          ),
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CO" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      await user.click(await screen.findByRole('button', { name: /Save/i }))

      const field = await screen.findByLabelText(/CDLE Account Number/i)
      await waitFor(() => {
        expect(field).toBeInvalid()
      })
      expect(await screen.findByText('ID format is invalid.')).toBeInTheDocument()
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Some values in Registrations for CO are invalid. Correct the highlighted fields and try again.',
      )
      expect(onEvent).not.toHaveBeenCalledWith(componentEvents.COMPANY_STATE_TAX_UPDATED)
    })

    it('shows server messages on fields in every section reported in one response', async () => {
      setupApiTestMocks()
      const valueError = (key: string, message: string) => ({
        error_key: 'requirements',
        category: 'nested_errors',
        metadata: { key },
        errors: [{ error_key: 'value', category: 'invalid_attribute_value', message }],
      })
      server.use(
        http.put(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json(
            {
              errors: [
                {
                  error_key: 'requirement_sets',
                  category: 'nested_errors',
                  metadata: { key: 'registrations', effective_from: null, state: 'CO' },
                  errors: [valueError('cdle-account-number', 'ID format is invalid.')],
                },
                {
                  error_key: 'requirement_sets',
                  category: 'nested_errors',
                  metadata: { key: 'taxrates', effective_from: '2022-01-01', state: 'CO' },
                  errors: [valueError('sui-rate', 'Rate is out of range.')],
                },
              ],
            },
            { status: 422 },
          ),
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CO" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      await user.click(await screen.findByRole('button', { name: /Save/i }))

      expect(await screen.findByText('ID format is invalid.')).toBeInTheDocument()
      expect(await screen.findByText('Rate is out of range.')).toBeInTheDocument()
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Some values in Registrations, Tax Rates for CO are invalid.',
      )
    })
  })

  describe('Requirements the user has not answered', () => {
    const onEvent = vi.fn()
    const user = userEvent.setup()
    const letterIdKey = 'ca-edd-letter-id'
    const letterIdMessage = 'Letter IDs begin with an ‘L’ followed by 10 numbers.'

    interface SubmittedBody {
      requirement_sets: Array<{
        key: string
        requirements: Array<{ key: string; value: string }>
      }>
    }

    const letterIdSet = {
      state: 'CA',
      key: 'authorizations',
      label: 'Authorizations',
      effective_from: null,
      requirements: [
        {
          key: letterIdKey,
          applicable_if: [],
          label: 'Enter a Letter ID from your tax account',
          value: null,
          editable: true,
          metadata: { type: 'text', mask: 'L##########' },
        },
      ],
    }

    const taxRatesSet = {
      state: 'CA',
      key: 'taxrates',
      label: 'Tax Rates',
      effective_from: null,
      requirements: [
        {
          key: 'rate-uuid',
          applicable_if: [],
          label: 'Unemployment tax rate',
          value: '0.02',
          editable: true,
          metadata: {
            type: 'tax_rate',
            validation: { type: 'min_max', min: '0.015', max: '0.062' },
          },
        },
      ],
    }

    const accountNumberSet = {
      state: 'CA',
      key: 'registrations',
      label: 'Registrations',
      effective_from: null,
      requirements: [
        {
          key: 'edd-account-number',
          applicable_if: [],
          label: 'EDD account number',
          value: '12345678',
          editable: true,
          metadata: { type: 'account_number', mask: '########' },
        },
      ],
    }

    function renderCalifornia(requirementSets: Array<Record<string, unknown>>) {
      const submittedBodies: SubmittedBody[] = []
      const updateRequirements = vi.fn<HttpResponseResolver>(async ({ request }) => {
        const body = (await request.json()) as SubmittedBody
        submittedBodies.push(body)

        const submittedLetterId = body.requirement_sets
          .flatMap(requirementSet => requirementSet.requirements)
          .find(requirement => requirement.key === letterIdKey)

        if (submittedLetterId && !/L\d{10}/.test(submittedLetterId.value)) {
          return HttpResponse.json(
            {
              errors: [
                {
                  error_key: 'requirement_sets',
                  category: 'nested_errors',
                  metadata: { key: 'authorizations', effective_from: null, state: 'CA' },
                  errors: [
                    {
                      error_key: 'requirements',
                      category: 'nested_errors',
                      metadata: { key: letterIdKey },
                      errors: [
                        {
                          error_key: 'value',
                          category: 'invalid_attribute_value',
                          message: letterIdMessage,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            { status: 422 },
          )
        }
        return HttpResponse.json({})
      })

      setupApiTestMocks()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json({
            company_uuid: 'company-123',
            state: 'CA',
            requirement_sets: requirementSets,
          }),
        ),
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`,
          updateRequirements,
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="CA" onEvent={onEvent} />
        </GustoTestProvider>,
      )

      return { submittedBodies, updateRequirements }
    }

    async function save() {
      await user.click(await screen.findByRole('button', { name: /Save/i }))
      await waitFor(() => {
        expect(onEvent).toHaveBeenCalledWith(
          componentEvents.COMPANY_STATE_TAX_UPDATED,
          expect.objectContaining({ requirementSets: expect.any(Array) }),
        )
      })
    }

    beforeEach(() => {
      onEvent.mockReset()
    })

    it('leaves a blank, never-answered requirement out of the submitted answers', async () => {
      const { submittedBodies } = renderCalifornia([letterIdSet, taxRatesSet])

      await save()

      expect(submittedBodies).toMatchObject([
        {
          requirement_sets: [
            { key: 'taxrates', requirements: [{ key: 'rate-uuid', value: '0.02' }] },
          ],
        },
      ])
    })

    it('does not call the API when none of the requirements has an answer to submit', async () => {
      const { updateRequirements } = renderCalifornia([letterIdSet])

      await save()

      expect(updateRequirements).not.toHaveBeenCalled()
    })

    it('submits the Letter ID once the user enters one', async () => {
      const { submittedBodies } = renderCalifornia([letterIdSet, taxRatesSet])

      await user.type(await screen.findByLabelText(/Letter ID/i), 'L1234567890')
      await save()

      expect(submittedBodies).toMatchObject([
        {
          requirement_sets: [
            { key: 'authorizations', requirements: [{ key: letterIdKey, value: 'L1234567890' }] },
            { key: 'taxrates', requirements: [{ key: 'rate-uuid', value: '0.02' }] },
          ],
        },
      ])
    })

    it('still submits a blank for a requirement that had an answer, so the user can clear it', async () => {
      const { submittedBodies } = renderCalifornia([accountNumberSet])

      await user.clear(await screen.findByLabelText(/EDD account number/i))
      await save()

      expect(submittedBodies).toMatchObject([
        {
          requirement_sets: [
            {
              key: 'registrations',
              requirements: [{ key: 'edd-account-number', value: '' }],
            },
          ],
        },
      ])
    })
  })

  describe('Requirements hidden by an unmet applicable_if condition', () => {
    type ConditionalSet = ReturnType<typeof buildConditionalTaxRequirementSet>

    async function renderConditionalSet(requirementSet: ConditionalSet) {
      const submittedBodies: unknown[] = []
      const updateResolver = vi.fn<HttpResponseResolver>(async ({ request }) => {
        submittedBodies.push(await request.json())
        return HttpResponse.json({})
      })
      setupApiTestMocks()
      server.use(
        http.get(`${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`, () =>
          HttpResponse.json({
            company_uuid: 'company-123',
            state: 'MA',
            requirement_sets: [requirementSet],
          }),
        ),
        http.put(
          `${API_BASE_URL}/v1/companies/:company_id/tax_requirements/:state`,
          updateResolver,
        ),
      )
      render(
        <GustoTestProvider>
          <StateTaxesForm companyId="company-123" state="MA" onEvent={onEvent} />
        </GustoTestProvider>,
      )
      await screen.findByLabelText(/UI contribution rate/i)
      return { user, form: screen, updateResolver, submittedBodies }
    }

    it('saves without validating or submitting a hidden one_of rate', async () => {
      const { user, form, updateResolver, submittedBodies } = await renderConditionalSet(
        buildConditionalTaxRequirementSet({ isExempt: true, conditionalRate: '0.0' }),
      )
      expect(form.queryByLabelText(/EMAC rate/i)).toBeNull()

      const contributionRate = form.getByLabelText(/UI contribution rate/i)
      await user.clear(contributionRate)
      await user.type(contributionRate, '3')
      await user.click(form.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(updateResolver).toHaveBeenCalledTimes(1)
      })
      expect(submittedBodies).toMatchObject([
        {
          requirement_sets: [
            {
              key: 'taxrates',
              requirements: [
                { key: 'ui-rate', value: '0.03' },
                { key: 'maemacexempt', value: 'true' },
              ],
            },
          ],
        },
      ])
    })

    it('saves when a hidden min_max rate is out of range', async () => {
      const { user, form, updateResolver } = await renderConditionalSet(
        buildConditionalTaxRequirementSet({
          isExempt: true,
          conditionalRate: '0.5',
          validation: { type: 'min_max', min: '0.01', max: '0.05' },
        }),
      )

      await user.click(form.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(updateResolver).toHaveBeenCalledTimes(1)
      })
    })

    it('blocks saving and shows the error when the invalid rate is visible', async () => {
      const { user, form, updateResolver } = await renderConditionalSet(
        buildConditionalTaxRequirementSet({ isExempt: false, conditionalRate: '0.0' }),
      )
      expect(form.getByLabelText(/EMAC rate/i)).toBeInTheDocument()

      await user.click(form.getByRole('button', { name: 'Save' }))

      expect(
        await form.findByText('Value must be one of: 0.0012, 0.0024, 0.0034'),
      ).toBeInTheDocument()
      expect(updateResolver).not.toHaveBeenCalled()
    })

    it('validates the rate again once it becomes applicable', async () => {
      const { user, form, updateResolver } = await renderConditionalSet(
        buildConditionalTaxRequirementSet({ isExempt: true, conditionalRate: '0.0' }),
      )

      await user.click(form.getByRole('radio', { name: 'No' }))
      expect(await form.findByLabelText(/EMAC rate/i)).toBeInTheDocument()
      await user.click(form.getByRole('button', { name: 'Save' }))

      expect(
        await form.findByText('Value must be one of: 0.0012, 0.0024, 0.0034'),
      ).toBeInTheDocument()
      expect(updateResolver).not.toHaveBeenCalled()
    })
  })
})
