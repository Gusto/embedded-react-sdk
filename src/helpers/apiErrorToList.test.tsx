import { describe, expect, it } from 'vitest'
import { getFieldErrors } from './apiErrorToList'

describe('getFieldErrors', () => {
  it('maps numbered address keys to their form field names', () => {
    const errorKeys = ['street_1', 'street_2'].flatMap(errorKey =>
      getFieldErrors({
        errorKey,
        category: 'invalid_attribute_value',
        message: 'Street is invalid',
      }).map(error => error.errorKey),
    )

    expect(errorKeys).toEqual(['street1', 'street2'])
  })

  it('maps numbered keys inside nested errors', () => {
    const result = getFieldErrors({
      errorKey: 'home_address',
      category: 'nested_errors',
      errors: [
        {
          errorKey: 'street_1',
          category: 'invalid_attribute_value',
          message: 'Street is invalid',
        },
        {
          errorKey: 'postal_code.value',
          category: 'invalid_attribute_value',
          message: 'Postal code is invalid',
        },
      ],
    })

    expect(result).toEqual([
      {
        errorKey: 'homeAddress.street1',
        category: 'invalid_attribute_value',
        message: 'Street is invalid',
      },
      {
        errorKey: 'homeAddress.postalCode.value',
        category: 'invalid_attribute_value',
        message: 'Postal code is invalid',
      },
    ])
  })
})
