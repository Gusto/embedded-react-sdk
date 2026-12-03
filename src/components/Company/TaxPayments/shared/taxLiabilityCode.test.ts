import { describe, expect, it } from 'vitest'
import { getTaxLiabilityLabelKey } from './taxLiabilityCode'

describe('getTaxLiabilityLabelKey', () => {
  it('maps a recognized tax code segment to its label key', () => {
    expect(getTaxLiabilityLabelKey('00-000-0000-FIT-000')).toBe('liabilities.taxCodes.FIT')
  })

  it.each([
    ['00-000-0000-ER_FUTA-000', 'liabilities.taxCodes.FUTA'],
    ['00-000-0000-ER_SUTA-000', 'liabilities.taxCodes.SUI'],
    ['00-000-0000-ER_SDI-000', 'liabilities.taxCodes.SDI'],
  ])('maps the backend code in %s to its label key', (uniqueTaxId, expectedKey) => {
    expect(getTaxLiabilityLabelKey(uniqueTaxId)).toBe(expectedKey)
  })

  it('returns undefined for an unrecognized code', () => {
    expect(getTaxLiabilityLabelKey('00-000-0000-XYZ-000')).toBeUndefined()
  })
})
