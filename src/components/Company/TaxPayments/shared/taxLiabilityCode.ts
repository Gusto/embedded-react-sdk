const TAX_CODE_LABEL_KEYS = {
  FIT: 'liabilities.taxCodes.FIT',
  FUTA: 'liabilities.taxCodes.FUTA',
  ER_FUTA: 'liabilities.taxCodes.FUTA',
  SIT: 'liabilities.taxCodes.SIT',
  SUI: 'liabilities.taxCodes.SUI',
  ER_SUTA: 'liabilities.taxCodes.SUI',
  SDI: 'liabilities.taxCodes.SDI',
  ER_SDI: 'liabilities.taxCodes.SDI',
} as const

type TaxCodeLabelKey = (typeof TAX_CODE_LABEL_KEYS)[keyof typeof TAX_CODE_LABEL_KEYS]

/**
 * Resolves the translation key for a tax liability's unique tax id (e.g. `00-000-0000-FIT-000`).
 *
 * @remarks
 * The tax code is the second-to-last dash-separated segment. Returns `undefined` for unrecognized
 * codes so callers can fall back to the raw id.
 *
 * @internal
 */
export function getTaxLiabilityLabelKey(uniqueTaxId: string): TaxCodeLabelKey | undefined {
  const code = uniqueTaxId.split('-').at(-2)
  return Object.entries(TAX_CODE_LABEL_KEYS).find(([knownCode]) => knownCode === code)?.[1]
}
