import { describe, expect, it } from 'vitest'
import { parseSplitAmount } from './parseSplitAmount'

describe('parseSplitAmount', () => {
  it('reads dollar strings and numeric percentages without changing units', () => {
    expect(parseSplitAmount('125.50')).toBe(125.5)
    expect(parseSplitAmount(60)).toBe(60)
    expect(parseSplitAmount('125.500')).toBe(125.5)
    expect(parseSplitAmount('125.501')).toBe(125.501)
    expect(parseSplitAmount(null)).toBeNull()
  })

  it.each(['', '$125.50', '-1', '1.2.3'])('rejects malformed allocation %j', value => {
    expect(() => parseSplitAmount(value)).toThrow('Invalid payment split amount')
  })
})
