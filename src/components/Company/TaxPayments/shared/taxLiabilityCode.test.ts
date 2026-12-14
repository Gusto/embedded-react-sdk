import { describe, expect, it } from 'vitest'
import { KNOWN_TAX_CODES, getTaxLiabilityLabelKey } from './taxLiabilityCode'
import taxPaymentDetailCopy from '@/i18n/en/Company.Management.TaxPaymentDetail.json'

describe('getTaxLiabilityLabelKey', () => {
  it.each([
    ['00-000-0000-FIT-000', 'liabilities.taxCodes.FIT'],
    ['00-000-0000-ER_FUTA-000', 'liabilities.taxCodes.ER_FUTA'],
    ['48-000-0000-ER_SUTA-000', 'liabilities.taxCodes.ER_SUTA'],
    ['06-000-0000-SDI-000', 'liabilities.taxCodes.SDI'],
    ['06-000-0000-ER_SDI-000', 'liabilities.taxCodes.ER_SDI'],
    ['16-000-0000-ER_SUTA_SC-013', 'liabilities.taxCodes.ER_SUTA_SC'],
  ])('maps the backend code in %s to its label key', (uniqueTaxId, expectedKey) => {
    expect(getTaxLiabilityLabelKey(uniqueTaxId)).toBe(expectedKey)
  })

  it('returns undefined for an unrecognized code', () => {
    expect(getTaxLiabilityLabelKey('00-000-0000-XYZ-000')).toBeUndefined()
  })

  it('has a label for every known tax code, and no label for any other', () => {
    expect(Object.keys(taxPaymentDetailCopy.liabilities.taxCodes).sort()).toEqual(
      [...KNOWN_TAX_CODES].sort(),
    )
  })
})
