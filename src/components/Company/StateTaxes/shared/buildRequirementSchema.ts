import { z } from 'zod'
import type { TFunction } from 'i18next'
import type { TaxRequirement } from '@gusto/embedded-api/models/components/taxrequirement'
import { getUniqueRhfKey } from './rhfKey'
import { isRequirementApplicable } from './applicableIf'

const REQUIREMENT_SET_KEY = 'requirementSet'

/** @internal */
export interface RequirementSchema {
  schema: z.ZodObject<Record<string, z.ZodUnknown>>
  defaults: Record<string, string | boolean | number | undefined>
}

/**
 * Builds a dynamic Zod schema and default values for a single set of tax requirements.
 *
 * @remarks
 * Each requirement is validated only while {@link isRequirementApplicable} says it applies to the
 * values being validated. An inapplicable requirement isn't rendered, so an issue on it would
 * block submission with no visible error. Validation runs at the object level because
 * applicability depends on sibling values; issues are still reported on the requirement's own
 * field path.
 *
 * @param requirements - The requirements to build a schema for.
 * @param t - A translator scoped so that `t('validations.oneOf', ...)` resolves to
 * `Company.StateTaxes`'s `form.validations.oneOf` key (i.e. call
 * `useTranslation('Company.StateTaxes', { keyPrefix: 'form' })` even from callers whose own
 * copy lives under a different keyPrefix).
 * @internal
 */
export function buildRequirementSchema(
  requirements: TaxRequirement[] | undefined,
  t: TFunction<'Company.StateTaxes', 'form'>,
): RequirementSchema {
  const shape: Record<string, z.ZodUnknown> = {}
  const fieldValidators: {
    requirement: TaxRequirement
    requirementKey: string
    fieldSchema: z.ZodType
  }[] = []
  const defaults: Record<string, string | boolean | number | undefined> = {}

  requirements?.forEach((requirement, index) => {
    if (!requirement.key) return

    const requirementKey = getUniqueRhfKey(requirement, index, requirements)

    const isPercentField =
      requirement.metadata?.type === 'tax_rate' || requirement.metadata?.type === 'percent'

    if (requirement.metadata?.type === 'radio') {
      defaults[requirementKey] = requirement.value ?? undefined
    } else if (requirement.metadata?.type === 'workers_compensation_rate') {
      defaults[requirementKey] =
        requirement.value !== null && requirement.value !== undefined
          ? Number(requirement.value)
          : undefined
    } else {
      defaults[requirementKey] = requirement.value ? String(requirement.value) : ''
    }

    let fieldSchema: z.ZodType = z.string().optional()

    const validation = requirement.metadata?.validation

    if (validation) {
      if (isPercentField && validation.type === 'one_of') {
        const oneOfValues = validation.rates as string[]
        fieldSchema = z
          .string()
          .optional()
          .refine(val => !val || oneOfValues.includes(val), {
            error: t('validations.oneOf', { values: oneOfValues.join(', ') }),
          })
      } else if (isPercentField && validation.type === 'min_max') {
        const min = validation.min !== undefined ? Number(validation.min) : undefined
        const max = validation.max !== undefined ? Number(validation.max) : undefined
        // Backstops PercentageField's own on-blur min/max check (which handles the
        // interactive case) in case a value ever reaches submission without a blur.
        fieldSchema = z
          .string()
          .optional()
          .superRefine((val, ctx) => {
            if (!val) return
            const num = Number(val)
            if (Number.isNaN(num)) return
            if (min !== undefined && num < min) {
              ctx.addIssue({
                code: 'custom',
                message: t('validations.minValue', { min: Number((min * 100).toFixed(4)) }),
              })
            } else if (max !== undefined && num > max) {
              ctx.addIssue({
                code: 'custom',
                message: t('validations.maxValue', { max: Number((max * 100).toFixed(4)) }),
              })
            }
          })
      }
    }

    if (requirement.metadata?.type === 'radio') {
      fieldSchema = z.boolean().optional()
    } else if (requirement.metadata?.type === 'workers_compensation_rate') {
      fieldSchema = z.number().optional()
    }
    shape[requirementKey] = z.unknown()
    fieldValidators.push({ requirement, requirementKey, fieldSchema })
  })

  const schema = z.object(shape).superRefine((values, ctx) => {
    fieldValidators.forEach(({ requirement, requirementKey, fieldSchema }) => {
      const isApplicable = isRequirementApplicable(requirement, REQUIREMENT_SET_KEY, {
        [REQUIREMENT_SET_KEY]: values,
      })
      if (!isApplicable) return

      fieldSchema.safeParse(values[requirementKey]).error?.issues.forEach(({ message, path }) => {
        ctx.addIssue({ code: 'custom', message, path: [requirementKey, ...path] })
      })
    })
  })

  return { schema, defaults }
}
