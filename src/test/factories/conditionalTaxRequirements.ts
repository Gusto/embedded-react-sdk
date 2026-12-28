type RateValidation =
  { type: 'one_of'; rates: string[] } | { type: 'min_max'; min: string; max: string }

interface ConditionalTaxRequirementsOptions {
  isExempt: boolean
  conditionalRate: string
  validation?: RateValidation
}

/**
 * Builds a tax rates requirement set, in API response shape, where answering "Yes" to the
 * exemption question makes the EMAC rate inapplicable.
 */
export function buildConditionalTaxRequirementSet({
  isExempt,
  conditionalRate,
  validation = { type: 'one_of', rates: ['0.0012', '0.0024', '0.0034'] },
}: ConditionalTaxRequirementsOptions) {
  return {
    state: 'MA',
    key: 'taxrates',
    label: 'Tax Rates',
    effective_from: '2026-01-01',
    requirements: [
      {
        key: 'ui-rate',
        label: 'UI contribution rate',
        value: '0.02',
        editable: true,
        metadata: {
          type: 'tax_rate',
          validation: { type: 'min_max', min: '0.005', max: '0.15' },
        },
      },
      {
        key: 'maemacexempt',
        label: 'Exempt from EMAC?',
        value: isExempt,
        editable: true,
        metadata: {
          type: 'radio',
          options: [
            { label: 'Yes', value: true },
            { label: 'No', value: false },
          ],
        },
      },
      {
        key: 'emac-rate',
        label: 'EMAC rate',
        value: conditionalRate,
        editable: true,
        applicable_if: [{ key: 'maemacexempt', value: false }],
        metadata: { type: 'tax_rate', validation },
      },
    ],
  }
}
