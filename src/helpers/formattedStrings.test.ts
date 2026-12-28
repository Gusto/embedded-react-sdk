import { expect, describe, it } from 'vitest'
import { createCommonT } from '@/test/createCommonT'
import {
  removeNonDigits,
  stripLeadingZeros,
  snakeCaseToCamelCase,
  camelCaseToSnakeCase,
  formatNumberAsCurrency,
  formatPayRate,
  formatCompensationRate,
  formatPhoneNumber,
  firstLastName,
} from './formattedStrings'

describe('formattedStrings', () => {
  describe('firstLastName', () => {
    it('joins first and last name', () => {
      expect(firstLastName({ first_name: 'jane', last_name: 'doe' })).toBe('Jane Doe')
    })

    it('includes a capitalized middle initial when present', () => {
      expect(firstLastName({ first_name: 'jane', middle_initial: 'm', last_name: 'doe' })).toBe(
        'Jane M Doe',
      )
    })

    it('omits the middle initial when absent', () => {
      expect(firstLastName({ first_name: 'jane', middle_initial: null, last_name: 'doe' })).toBe(
        'Jane Doe',
      )
    })
  })

  describe('removeNonDigits', () => {
    it('should return empty string for empty input', () => {
      expect(removeNonDigits('')).toBe('')
    })

    it('should remove non-digits', () => {
      expect(removeNonDigits('a12-34/5 6b_78@90)')).toBe('1234567890')
    })
  })

  describe('stripLeadingZeros', () => {
    it('strips redundant leading zeros', () => {
      expect(stripLeadingZeros('05')).toBe('5')
      expect(stripLeadingZeros('0123')).toBe('123')
      expect(stripLeadingZeros('000')).toBe('0')
      expect(stripLeadingZeros('00')).toBe('0')
    })

    it('preserves a lone zero and an empty string', () => {
      expect(stripLeadingZeros('0')).toBe('0')
      expect(stripLeadingZeros('')).toBe('')
    })

    it('preserves a leading zero before a decimal point', () => {
      expect(stripLeadingZeros('0.5')).toBe('0.5')
      expect(stripLeadingZeros('00.5')).toBe('0.5')
    })

    it('leaves non-leading zeros untouched', () => {
      expect(stripLeadingZeros('10')).toBe('10')
      expect(stripLeadingZeros('100')).toBe('100')
      expect(stripLeadingZeros('40.00')).toBe('40.00')
    })

    it('retains a leading sign', () => {
      expect(stripLeadingZeros('-05')).toBe('-5')
      expect(stripLeadingZeros('-0')).toBe('-0')
    })
  })

  describe('snakeCaseToCamelCase', () => {
    it('should convert snake_case to camelCase', () => {
      expect(snakeCaseToCamelCase('hello_world')).toBe('helloWorld')
    })

    it('should handle multiple underscores', () => {
      expect(snakeCaseToCamelCase('first_name_last_name')).toBe('firstNameLastName')
    })

    it('should drop underscores before digits', () => {
      expect(snakeCaseToCamelCase('street_1')).toBe('street1')
      expect(snakeCaseToCamelCase('street_2')).toBe('street2')
    })

    it('should convert each segment of a dotted path', () => {
      expect(snakeCaseToCamelCase('home_address.street_1.value')).toBe('homeAddress.street1.value')
    })

    it('should handle single word without underscores', () => {
      expect(snakeCaseToCamelCase('hello')).toBe('hello')
    })

    it('should handle empty string', () => {
      expect(snakeCaseToCamelCase('')).toBe('')
    })
  })

  describe('camelCaseToSnakeCase', () => {
    it('should convert camelCase to snake_case', () => {
      expect(camelCaseToSnakeCase('helloWorld')).toBe('hello_world')
    })

    it('should handle multiple capital letters', () => {
      expect(camelCaseToSnakeCase('firstNameLastName')).toBe('first_name_last_name')
    })

    it('should handle single word without capital letters', () => {
      expect(camelCaseToSnakeCase('hello')).toBe('hello')
    })

    it('should handle empty string', () => {
      expect(camelCaseToSnakeCase('')).toBe('')
    })
  })

  describe('formatNumberAsCurrency', () => {
    it('should format numbers with comma separators and two decimal places', () => {
      expect(formatNumberAsCurrency(1000)).toBe('$1,000.00')
      expect(formatNumberAsCurrency(25.5)).toBe('$25.50')
      expect(formatNumberAsCurrency(0)).toBe('$0.00')
    })
  })

  describe('formatCompensationRate', () => {
    const mockT = createCommonT({
      compensationRateFormats: {
        hourly: '{{amount}} per hour',
        weekly: '{{amount}} per week',
        monthly: '{{amount}} per month',
        yearly: '{{amount}} per year',
        paycheck: '{{amount}} per paycheck',
      },
    })

    it('displays weekly and monthly rates as-is without annualizing', () => {
      expect(formatCompensationRate({ rate: 1000, paymentUnit: 'Week', t: mockT })).toBe(
        '$1,000.00 per week',
      )
      expect(formatCompensationRate({ rate: 5000, paymentUnit: 'Month', t: mockT })).toBe(
        '$5,000.00 per month',
      )
    })

    it('displays hourly and yearly rates the same as formatPayRate', () => {
      expect(formatCompensationRate({ rate: 25.5, paymentUnit: 'Hour', t: mockT })).toBe(
        '$25.50 per hour',
      )
      expect(formatCompensationRate({ rate: 75000, paymentUnit: 'Year', t: mockT })).toBe(
        '$75,000.00 per year',
      )
    })

    it('falls back to currency amount for unknown payment units', () => {
      expect(formatCompensationRate({ rate: 100, paymentUnit: 'Unknown', t: mockT })).toBe(
        '$100.00',
      )
    })
  })

  describe('formatPayRate', () => {
    const mockT = createCommonT({
      payRateFormats: {
        hourly: '{{amount}}/hr',
        weekly: '{{amount}}/yr',
        monthly: '{{amount}}/yr',
        yearly: '{{amount}}/yr',
        paycheck: '{{amount}}/paycheck',
      },
    })

    it('should format pay rates with basic functionality', () => {
      const result = formatPayRate({ rate: 25.5, paymentUnit: 'Hour', t: mockT })
      expect(typeof result).toBe('string')
      expect(result).toBe('$25.50/hr')
    })

    it('should handle different payment units', () => {
      const hourlyResult = formatPayRate({ rate: 25.5, paymentUnit: 'Hour', t: mockT })
      const yearlyResult = formatPayRate({ rate: 75000, paymentUnit: 'Year', t: mockT })
      const unknownResult = formatPayRate({ rate: 100, paymentUnit: 'Unknown', t: mockT })

      expect(hourlyResult).toBe('$25.50/hr')
      expect(yearlyResult).toBe('$75,000.00/yr')
      expect(unknownResult).toBe('$100.00')
    })

    it('should handle weekly and monthly calculations correctly', () => {
      const weeklyResult = formatPayRate({ rate: 1000, paymentUnit: 'Week', t: mockT })
      const monthlyResult = formatPayRate({ rate: 5000, paymentUnit: 'Month', t: mockT })

      // Weekly: 1000 * 52 = 52000 (annualized)
      expect(weeklyResult).toBe('$52,000.00/yr')
      // Monthly: 5000 * 12 = 60000 (annualized)
      expect(monthlyResult).toBe('$60,000.00/yr')
    })
  })

  describe('formatPhoneNumber', () => {
    it('should format 10-digit phone number', () => {
      expect(formatPhoneNumber('4157778888')).toBe('415-777-8888')
      expect(formatPhoneNumber(4157778888)).toBe('415-777-8888')
    })

    it('should format 11-digit phone number starting with 1', () => {
      expect(formatPhoneNumber('14157778888')).toBe('415-777-8888')
      expect(formatPhoneNumber(14157778888)).toBe('415-777-8888')
    })

    it('should handle phone numbers with formatting characters', () => {
      expect(formatPhoneNumber('(415) 777-8888')).toBe('415-777-8888')
      expect(formatPhoneNumber('415.777.8888')).toBe('415-777-8888')
      expect(formatPhoneNumber('+1 415-777-8888')).toBe('415-777-8888')
      expect(formatPhoneNumber('1-415-777-8888')).toBe('415-777-8888')
    })

    it('should return empty string for null or undefined', () => {
      expect(formatPhoneNumber(null)).toBe('')
      expect(formatPhoneNumber(undefined)).toBe('')
      expect(formatPhoneNumber('')).toBe('')
    })

    it('should return just digits for invalid length phone numbers', () => {
      expect(formatPhoneNumber('123')).toBe('123')
      expect(formatPhoneNumber('12345')).toBe('12345')
      expect(formatPhoneNumber('123456789012')).toBe('123456789012')
    })

    it('should return just digits for 11-digit number not starting with 1', () => {
      expect(formatPhoneNumber('24157778888')).toBe('24157778888')
    })
  })
})
