import { describe, expect, it } from 'vitest'
import { normalizeSignatoryTitle } from './signatoryTitle'

describe('normalizeSignatoryTitle', () => {
  it('maps API casing and spacing to the matching title key', () => {
    expect(normalizeSignatoryTitle('President')).toBe('PRESIDENT')
    expect(normalizeSignatoryTitle('vice president')).toBe('VICE_PRESIDENT')
  })

  it('returns an unrecognized title unchanged', () => {
    expect(normalizeSignatoryTitle('CEO')).toBe('CEO')
  })
})
