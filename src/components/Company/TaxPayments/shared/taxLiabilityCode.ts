/**
 * Tax codes the reference data defines, as they appear in a liability's unique tax id.
 *
 * @internal
 */
export const KNOWN_TAX_CODES = [
  'FIT',
  'FICA',
  'ER_FICA',
  'MEDI',
  'MEDI2',
  'ER_MEDI',
  'ER_FUTA',
  'ER_SUTA',
  'ER_SUTA_SC',
  'SIT',
  'SITCD',
  'SDI',
  'ER_SDI',
  'SUI',
  'FLI',
  'ER_FLI',
  'MLI',
  'ER_MLI',
  'CNTY',
  'SCHL',
  'JEDD',
  'OLF',
  'OLTS',
  'TRANS',
  'ER_TRANS',
  'ER_POP',
  'ER_EHT',
  'WC',
  'ER_WC',
  'ER_CRED',
  'ER_EMAC',
  'ER_EMACS',
  'CCC',
  'ER_CCC',
  'SST',
  'MHT',
  'LTI',
  'SCT',
] as const

type KnownTaxCode = (typeof KNOWN_TAX_CODES)[number]

type TaxCodeLabelKey = `liabilities.taxCodes.${KnownTaxCode}`

function isKnownTaxCode(code: string | undefined): code is KnownTaxCode {
  return KNOWN_TAX_CODES.some(knownCode => knownCode === code)
}

/**
 * Resolves the translation key for a tax liability's unique tax id (e.g. `00-000-0000-FIT-000`).
 *
 * @remarks
 * The tax code is the second-to-last dash-separated segment, so `16-000-0000-ER_SUTA_SC-013`
 * resolves `ER_SUTA_SC` and ignores the trailing component. Returns `undefined` for unrecognized
 * codes so callers can fall back to the raw id.
 *
 * @internal
 */
export function getTaxLiabilityLabelKey(uniqueTaxId: string): TaxCodeLabelKey | undefined {
  const code = uniqueTaxId.split('-').at(-2)
  return isKnownTaxCode(code) ? `liabilities.taxCodes.${code}` : undefined
}
