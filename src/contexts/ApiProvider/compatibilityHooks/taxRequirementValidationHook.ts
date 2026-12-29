import { createResponseBodyHook, isRecord, isUnknownArray } from './createResponseBodyHook'

const TAX_REQUIREMENTS_STATE_OPERATION_ID = 'get-v1-companies-company_uuid-tax_requirements-state'

const stripNullValidation = (requirement: unknown): unknown => {
  if (!isRecord(requirement)) return requirement
  const { metadata } = requirement
  if (!isRecord(metadata) || metadata.validation !== null) return requirement

  const { validation: _validation, ...rest } = metadata
  return { ...requirement, metadata: rest }
}

const stripFromRequirementSet = (requirementSet: unknown): unknown => {
  if (!isRecord(requirementSet) || !isUnknownArray(requirementSet.requirements)) {
    return requirementSet
  }

  const original = requirementSet.requirements
  const requirements = original.map(stripNullValidation)
  const changed = requirements.some((item, i) => item !== original[i])
  return changed ? { ...requirementSet, requirements } : requirementSet
}

/**
 * Temporary workaround for a tax requirements response compatibility gap: a requirement's
 * `metadata.validation` is generated as a non-nullable optional object in `@gusto/embedded-api`, so
 * a response with `validation: null` throws an `SDKValidationError` -- rejecting the whole state's
 * requirements. This afterSuccess hook deletes an explicit `validation: null` before the SDK's zod
 * parse, collapsing it to the "omitted" shape the schema already accepts and that means no extra
 * validation applies. Remove once the generated client accepts `validation: null` directly.
 *
 * @internal
 */
export const taxRequirementValidationHook = createResponseBodyHook(
  [TAX_REQUIREMENTS_STATE_OPERATION_ID],
  body => {
    if (!isRecord(body) || !isUnknownArray(body.requirement_sets)) return undefined

    const original = body.requirement_sets
    const requirementSets = original.map(stripFromRequirementSet)
    if (requirementSets.every((set, i) => set === original[i])) return undefined

    return { ...body, requirement_sets: requirementSets }
  },
)
