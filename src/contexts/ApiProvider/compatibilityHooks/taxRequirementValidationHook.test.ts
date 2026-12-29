import { describe, test, expect } from 'vitest'
import { TaxRequirementsState$inboundSchema } from '@gusto/embedded-api/models/components/taxrequirementsstate'
import { taxRequirementValidationHook } from './taxRequirementValidationHook'

const OPERATION_ID = 'get-v1-companies-company_uuid-tax_requirements-state'

const context = (operationID: string) =>
  ({ operationID }) as Parameters<typeof taxRequirementValidationHook.afterSuccess>[0]

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json', 'x-request-id': 'req-1' },
  })

const minMax = { type: 'min_max', min: '0.01', max: '0.05' }

const taxRate = (key: string, validation: unknown) => ({
  key,
  metadata: { type: 'tax_rate', ...(validation === undefined ? {} : { validation }) },
})

const stateRequirements = (first: unknown, second: unknown) => ({
  state: 'CO',
  requirement_sets: [
    { key: 'registrations', requirements: [{ key: 'account', metadata: { type: 'text' } }] },
    { key: 'taxrates', requirements: [taxRate('rate-1', first), taxRate('rate-2', second)] },
  ],
})

describe('taxRequirementValidationHook', () => {
  test('passes unrelated operations through untouched', async () => {
    const response = jsonResponse(stateRequirements(null, minMax))

    const result = await taxRequirementValidationHook.afterSuccess(context('getPayroll'), response)

    expect(result).toBe(response)
  })

  test('leaves a response with present or omitted validation untouched', async () => {
    const response = jsonResponse(stateRequirements(undefined, minMax))

    const result = await taxRequirementValidationHook.afterSuccess(context(OPERATION_ID), response)

    expect(result).toBe(response)
  })

  test('strips a null validation so the whole response parses', async () => {
    const body = stateRequirements(null, minMax)
    expect(TaxRequirementsState$inboundSchema.safeParse(body).success).toBe(false)

    const result = await taxRequirementValidationHook.afterSuccess(
      context(OPERATION_ID),
      jsonResponse(body),
    )

    const remapped: unknown = await result.json()
    expect(remapped).toEqual(stateRequirements(undefined, minMax))
    expect(TaxRequirementsState$inboundSchema.safeParse(remapped).success).toBe(true)
  })

  test('preserves status and headers on a remapped response', async () => {
    const result = await taxRequirementValidationHook.afterSuccess(
      context(OPERATION_ID),
      jsonResponse(stateRequirements(null, minMax)),
    )

    expect(result.status).toBe(200)
    expect(result.headers.get('x-request-id')).toBe('req-1')
  })
})
